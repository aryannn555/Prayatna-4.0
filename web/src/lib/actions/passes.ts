'use server';

import { createClient as createServerUserClient } from '@/lib/supabase/server';
import { supabaseAdmin, verifyAdminCaller } from '@/lib/supabaseAdmin';
import type { MealType } from '@/types/database';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MealSlotSchema = z.object({
  day: z.coerce.number().int().min(1).max(10),
  mealType: z.enum(['breakfast', 'lunch', 'high_tea', 'dinner']),
  label: z.string().min(2).max(50),
  isEnabled: z.boolean().default(true),
});

const MEAL_SORT_ORDER: Record<MealType, number> = {
  breakfast: 1,
  lunch: 2,
  high_tea: 3,
  dinner: 4,
};

function parseQrUserId(rawPayload: string): string | null {
  const trimmed = rawPayload.trim();
  if (!trimmed) return null;

  if (UUID_REGEX.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = JSON.parse(trimmed) as { app?: unknown; uid?: unknown };
    if (
      parsed &&
      typeof parsed.uid === 'string' &&
      UUID_REGEX.test(parsed.uid.trim())
    ) {
      return parsed.uid.trim();
    }
  } catch {
    // Not JSON; fall through to null
  }

  return null;
}

export interface MealSlotWithCount {
  id: string;
  day: number;
  meal_type: MealType;
  label: string;
  is_enabled: boolean;
  sort_order: number;
  created_at: string;
  claim_count: number;
}

export async function getMealSlotsWithCounts(): Promise<MealSlotWithCount[]> {
  await verifyAdminCaller();

  const { data: slots, error: slotsError } = await supabaseAdmin
    .from('meal_slots')
    .select('*')
    .order('day', { ascending: true })
    .order('sort_order', { ascending: true });

  if (slotsError) {
    if (slotsError.code === 'PGRST205') {
      throw new Error(
        'Pass tables not found. Please run supabase/migrations/20261224000001_passes_and_resting_room.sql in your Supabase SQL Editor.'
      );
    }
    throw slotsError;
  }

  const { data: claims, error: claimsError } = await supabaseAdmin
    .from('meal_claims')
    .select('meal_slot_id');

  if (claimsError) throw claimsError;

  const counts = new Map<string, number>();
  for (const c of claims ?? []) {
    counts.set(c.meal_slot_id, (counts.get(c.meal_slot_id) ?? 0) + 1);
  }

  return (slots ?? []).map((slot) => ({
    ...slot,
    claim_count: counts.get(slot.id) ?? 0,
  }));
}

export async function toggleMealSlot(slotId: string, isEnabled: boolean) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin
    .from('meal_slots')
    .update({ is_enabled: isEnabled })
    .eq('id', slotId);

  if (error) throw error;
  revalidatePath('/admin/meals');
  revalidatePath('/admin/scanner');
}

export async function upsertMealSlot(input: {
  day: number;
  mealType: MealType;
  label: string;
  isEnabled?: boolean;
}) {
  await verifyAdminCaller();
  const validated = MealSlotSchema.parse(input);
  const sortOrder = (validated.day - 1) * 4 + MEAL_SORT_ORDER[validated.mealType];

  const { error } = await supabaseAdmin.from('meal_slots').upsert(
    {
      day: validated.day,
      meal_type: validated.mealType,
      label: validated.label.trim(),
      is_enabled: validated.isEnabled,
      sort_order: sortOrder,
    },
    { onConflict: 'day,meal_type' }
  );

  if (error) throw error;
  revalidatePath('/admin/meals');
  revalidatePath('/admin/scanner');
}

export async function deleteMealSlot(slotId: string) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin
    .from('meal_slots')
    .delete()
    .eq('id', slotId);

  if (error) throw error;
  revalidatePath('/admin/meals');
  revalidatePath('/admin/scanner');
}

export interface ActiveRestingPassItem {
  id: string;
  userId: string;
  fullName: string;
  email: string | null;
  teamId: string;
  teamName: string;
  teamRoom: string | null;
  admittedAt: string;
}

export interface TeamRestingSummary {
  teamId: string;
  teamName: string;
  teamRoom: string | null;
  teamSize: number;
  maxResting: number;
  activeRestingCount: number;
  restingMembers: {
    userId: string;
    fullName: string;
    admittedAt: string;
  }[];
}

export async function getActiveRestingOverview(): Promise<{
  activePasses: ActiveRestingPassItem[];
  teams: TeamRestingSummary[];
}> {
  await verifyAdminCaller();

  const [
    { data: teams, error: teamsError },
    { data: participants, error: participantsError },
    { data: activePassesRaw, error: passesError },
  ] = await Promise.all([
    supabaseAdmin
      .from('teams')
      .select('id, name, room')
      .order('name', { ascending: true }),
    supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, team_id')
      .eq('role', 'participant')
      .not('team_id', 'is', null),
    supabaseAdmin
      .from('resting_passes')
      .select('id, user_id, team_id, admitted_at')
      .is('exited_at', null)
      .order('admitted_at', { ascending: false }),
  ]);

  if (teamsError) throw teamsError;
  if (participantsError) throw participantsError;
  if (passesError) {
    if (passesError.code === 'PGRST205') {
      throw new Error(
        'Resting room table not found. Please run supabase/migrations/20261224000001_passes_and_resting_room.sql in your Supabase SQL Editor.'
      );
    }
    throw passesError;
  }

  const teamMap = new Map(
    (teams ?? []).map((t) => [t.id, { name: t.name, room: t.room }])
  );
  const participantMap = new Map(
    (participants ?? []).map((p) => [p.id, p])
  );

  const teamSizeMap = new Map<string, number>();
  for (const p of participants ?? []) {
    if (p.team_id) {
      teamSizeMap.set(p.team_id, (teamSizeMap.get(p.team_id) ?? 0) + 1);
    }
  }

  const teamActiveMap = new Map<
    string,
    { userId: string; fullName: string; admittedAt: string }[]
  >();
  const activePasses: ActiveRestingPassItem[] = [];

  for (const pass of activePassesRaw ?? []) {
    const p = participantMap.get(pass.user_id);
    const t = teamMap.get(pass.team_id);
    const fullName = p?.full_name || p?.email || 'Participant';
    const teamName = t?.name || 'Unknown Team';
    const teamRoom = t?.room ?? null;

    activePasses.push({
      id: pass.id,
      userId: pass.user_id,
      fullName,
      email: p?.email ?? null,
      teamId: pass.team_id,
      teamName,
      teamRoom,
      admittedAt: pass.admitted_at,
    });

    const existing = teamActiveMap.get(pass.team_id) ?? [];
    existing.push({
      userId: pass.user_id,
      fullName,
      admittedAt: pass.admitted_at,
    });
    teamActiveMap.set(pass.team_id, existing);
  }

  const teamSummaries: TeamRestingSummary[] = (teams ?? []).map((t) => {
    const size = teamSizeMap.get(t.id) ?? 0;
    const restingMembers = teamActiveMap.get(t.id) ?? [];
    return {
      teamId: t.id,
      teamName: t.name,
      teamRoom: t.room,
      teamSize: size,
      maxResting: Math.max(0, size - 2),
      activeRestingCount: restingMembers.length,
      restingMembers,
    };
  });

  teamSummaries.sort(
    (a, b) =>
      b.activeRestingCount - a.activeRestingCount ||
      a.teamName.localeCompare(b.teamName)
  );

  return { activePasses, teams: teamSummaries };
}

export interface MealScanResult {
  status: 'approved' | 'already_claimed' | 'error';
  message: string;
  claimedAt?: string;
  participantName?: string;
  teamName?: string | null;
  slotLabel?: string;
}

export async function scanMealQr(input: {
  qrPayload: string;
  mealSlotId: string;
}): Promise<MealScanResult> {
  await verifyAdminCaller();

  const userId = parseQrUserId(input.qrPayload);
  if (!userId) {
    return {
      status: 'error',
      message: 'Invalid QR code. Ask the participant to open their Driver Pass QR.',
    };
  }

  const userClient = (await createServerUserClient()) as unknown as typeof supabaseAdmin;
  const { data, error } = await userClient.rpc('scan_meal_pass', {
    p_user_id: userId,
    p_meal_slot_id: input.mealSlotId,
  });

  if (error) {
    return { status: 'error', message: error.message };
  }

  revalidatePath('/admin/meals');
  return data as unknown as MealScanResult;
}

export interface RestingScanResult {
  status: 'admitted' | 'already_inside' | 'checked_out' | 'denied' | 'error';
  message: string;
  admittedAt?: string;
  participantName?: string;
  teamName?: string;
  teamRoom?: string | null;
  activeCount?: number;
  maxResting?: number;
  teamSize?: number;
  restingMembers?: string[];
}

export async function scanRestingQr(input: {
  qrPayload: string;
  action?: 'scan' | 'checkout';
}): Promise<RestingScanResult> {
  await verifyAdminCaller();

  const userId = parseQrUserId(input.qrPayload);
  if (!userId) {
    return {
      status: 'error',
      message: 'Invalid QR code. Ask the participant to open their Resting Room QR.',
    };
  }

  const userClient = (await createServerUserClient()) as unknown as typeof supabaseAdmin;
  const { data, error } = await userClient.rpc('scan_resting_pass', {
    p_user_id: userId,
    p_action: input.action ?? 'scan',
  });

  if (error) {
    return { status: 'error', message: error.message };
  }

  revalidatePath('/admin/resting');
  return data as unknown as RestingScanResult;
}
