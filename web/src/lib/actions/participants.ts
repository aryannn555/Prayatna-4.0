'use server';

import { supabaseAdmin, verifyAdminCaller } from '@/lib/supabaseAdmin';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';

const ParticipantSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  teamId: z.string().uuid().nullable().optional(),
  busId: z.string().uuid().nullable().optional(),
});

function getInitialPassword(): string {
  const pwd = process.env.INITIAL_PASSWORD;
  if (!pwd) {
    throw new Error(
      'Security error: INITIAL_PASSWORD is not set in environment. Set it in .env.local to proceed.'
    );
  }
  return pwd;
}

export async function getParticipants() {
  await verifyAdminCaller();

  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select(`
      id,
      full_name,
      email,
      phone,
      team_id,
      bus_id,
      must_change_password,
      role,
      created_at,
      teams (id, name),
      buses (id, name)
    `)
    .eq('role', 'participant')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function addParticipant(formData: {
  fullName: string;
  email: string;
  phone?: string;
  teamId?: string | null;
  busId?: string | null;
}) {
  await verifyAdminCaller();
  const validated = ParticipantSchema.parse(formData);

  // 1. Create auth user
  const { data: authData, error: authError } =
    await supabaseAdmin.auth.admin.createUser({
      email: validated.email.trim().toLowerCase(),
      password: getInitialPassword(),
      email_confirm: true,
      app_metadata: { role: 'participant' },
      user_metadata: { full_name: validated.fullName.trim() },
    });

  if (authError || !authData.user) {
    throw new Error(authError?.message || 'Failed to create auth user');
  }

  // 2. Profile is created by DB trigger, now update details
  const { error: profileError } = await supabaseAdmin
    .from('profiles')
    .update({
      full_name: validated.fullName.trim(),
      phone: validated.phone?.trim() || null,
      team_id: validated.teamId || null,
      bus_id: validated.busId || null,
      must_change_password: true,
      role: 'participant',
    })
    .eq('id', authData.user.id);

  if (profileError) throw profileError;

  revalidatePath('/admin/participants');
  revalidatePath('/admin');
  return { success: true, userId: authData.user.id };
}

export async function resetParticipantPassword(userId: string) {
  await verifyAdminCaller();

  const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(
    userId,
    {
      password: getInitialPassword(),
    }
  );

  if (authError) throw authError;

  const { error: profError } = await supabaseAdmin
    .from('profiles')
    .update({ must_change_password: true })
    .eq('id', userId);

  if (profError) throw profError;

  revalidatePath('/admin/participants');
  return { success: true };
}

export async function updateParticipant(
  userId: string,
  formData: {
    fullName?: string;
    phone?: string;
    teamId?: string | null;
    busId?: string | null;
  }
) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin
    .from('profiles')
    .update({
      full_name: formData.fullName?.trim(),
      phone: formData.phone?.trim() || null,
      team_id: formData.teamId || null,
      bus_id: formData.busId || null,
    })
    .eq('id', userId);

  if (error) throw error;

  revalidatePath('/admin/participants');
  return { success: true };
}

export async function deleteParticipant(userId: string) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error) throw error;

  revalidatePath('/admin/participants');
  revalidatePath('/admin');
  return { success: true };
}

export interface CSVImportRow {
  full_name: string;
  email: string;
  phone?: string;
  team_name?: string;
  bus_name?: string;
}

export async function importParticipantsCSV(
  rows: CSVImportRow[],
  dryRun = false
) {
  await verifyAdminCaller();

  const results = {
    total: rows.length,
    valid: 0,
    created: 0,
    skipped: 0,
    errors: [] as { row: number; email: string; reason: string }[],
  };

  // Fetch existing emails to prevent duplicate creations
  const { data: existingProfiles } = await supabaseAdmin
    .from('profiles')
    .select('email');
  const existingEmails = new Set(
    (existingProfiles ?? []).map((p) => p.email?.toLowerCase()).filter(Boolean)
  );

  // Fetch teams and buses for matching
  const { data: teams } = await supabaseAdmin.from('teams').select('id, name');
  const { data: buses } = await supabaseAdmin.from('buses').select('id, name');

  const teamMap = new Map(teams?.map((t) => [t.name.toLowerCase().trim(), t.id]));
  const busMap = new Map(buses?.map((b) => [b.name.toLowerCase().trim(), b.id]));

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 1;

    const email = row.email?.trim().toLowerCase();
    const fullName = row.full_name?.trim();

    if (!email || !fullName) {
      results.errors.push({
        row: rowNum,
        email: email || 'unknown',
        reason: 'Missing email or full name',
      });
      continue;
    }

    if (existingEmails.has(email)) {
      results.skipped++;
      continue;
    }

    results.valid++;

    if (!dryRun) {
      try {
        let teamId = row.team_name ? teamMap.get(row.team_name.toLowerCase().trim()) : null;
        // Upsert team if it doesn't exist yet
        if (row.team_name && !teamId) {
          const { data: newTeam } = await supabaseAdmin
            .from('teams')
            .insert({ name: row.team_name.trim() })
            .select('id')
            .single();
          if (newTeam) {
            teamId = newTeam.id;
            teamMap.set(row.team_name.toLowerCase().trim(), newTeam.id);
          }
        }

        const busId = row.bus_name ? busMap.get(row.bus_name.toLowerCase().trim()) : null;

        const { data: authUser, error: authErr } =
          await supabaseAdmin.auth.admin.createUser({
            email,
            password: getInitialPassword(),
            email_confirm: true,
            app_metadata: { role: 'participant' },
            user_metadata: { full_name: fullName },
          });

        if (authErr || !authUser.user) {
          throw new Error(authErr?.message || 'Failed to create user');
        }

        await supabaseAdmin
          .from('profiles')
          .update({
            full_name: fullName,
            phone: row.phone?.trim() || null,
            team_id: teamId || null,
            bus_id: busId || null,
            must_change_password: true,
            role: 'participant',
          })
          .eq('id', authUser.user.id);

        results.created++;
        existingEmails.add(email);
      } catch (err) {
        results.errors.push({
          row: rowNum,
          email,
          reason: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }
  }

  if (!dryRun) {
    revalidatePath('/admin/participants');
    revalidatePath('/admin');
  }

  return results;
}
