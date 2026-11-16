'use server';

import { supabaseAdmin, verifyAdminCaller } from '@/lib/supabaseAdmin';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const TeamSchema = z.object({
  name: z.string().min(2, 'Team name must be at least 2 characters'),
  room: z.string().optional().nullable(),
  track: z.string().optional().nullable(),
});

export async function getTeams() {
  await verifyAdminCaller();

  const { data: teams, error } = await supabaseAdmin
    .from('teams')
    .select(`
      id,
      name,
      room,
      track,
      created_at,
      profiles (id)
    `)
    .order('name', { ascending: true });

  if (error) throw error;

  return (teams ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    room: t.room,
    track: t.track,
    created_at: t.created_at,
    memberCount: Array.isArray(t.profiles) ? t.profiles.length : 0,
  }));
}

export async function createTeam(formData: {
  name: string;
  room?: string | null;
  track?: string | null;
}) {
  await verifyAdminCaller();
  const validated = TeamSchema.parse(formData);

  const { data, error } = await supabaseAdmin
    .from('teams')
    .insert({
      name: validated.name.trim(),
      room: validated.room?.trim() || null,
      track: validated.track?.trim() || null,
    })
    .select()
    .single();

  if (error) throw error;

  revalidatePath('/admin/teams');
  revalidatePath('/admin');
  return { success: true, team: data };
}

export async function updateTeam(
  teamId: string,
  formData: {
    name?: string;
    room?: string | null;
    track?: string | null;
  }
) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin
    .from('teams')
    .update({
      name: formData.name?.trim(),
      room: formData.room?.trim() || null,
      track: formData.track?.trim() || null,
    })
    .eq('id', teamId);

  if (error) throw error;

  revalidatePath('/admin/teams');
  return { success: true };
}

export async function deleteTeam(teamId: string) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin.from('teams').delete().eq('id', teamId);
  if (error) throw error;

  revalidatePath('/admin/teams');
  revalidatePath('/admin');
  return { success: true };
}

export async function importTeamsCSV(
  rows: { name: string; room?: string; track?: string }[]
) {
  await verifyAdminCaller();

  let created = 0;
  let updated = 0;

  for (const row of rows) {
    if (!row.name || !row.name.trim()) continue;

    const name = row.name.trim();
    const room = row.room?.trim() || null;
    const track = row.track?.trim() || null;

    const { data: existing } = await supabaseAdmin
      .from('teams')
      .select('id')
      .eq('name', name)
      .maybeSingle();

    if (existing) {
      await supabaseAdmin
        .from('teams')
        .update({ room, track })
        .eq('id', existing.id);
      updated++;
    } else {
      await supabaseAdmin
        .from('teams')
        .insert({ name, room, track });
      created++;
    }
  }

  revalidatePath('/admin/teams');
  revalidatePath('/admin');
  return { success: true, created, updated };
}
