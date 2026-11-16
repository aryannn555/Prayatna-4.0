'use server';

import { supabaseAdmin, verifyAdminCaller } from '@/lib/supabaseAdmin';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const JudgeSchema = z.object({
  judgeCode: z.string().min(2, 'Judge code must be at least 2 characters'),
  displayName: z.string().min(2, 'Display name must be at least 2 characters'),
});

// 8 readable characters without look-alike letters (no 0/O, 1/I/l, 5/S, 8/B)
const READABLE_CHARS = '234679ACDEFGHJKLMNPRTUVWXYZ';

function generateReadablePassword(length = 8): string {
  let result = '';
  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * READABLE_CHARS.length);
    result += READABLE_CHARS[randomIndex];
  }
  return result;
}

export async function getJudges() {
  await verifyAdminCaller();

  const { data: judges, error } = await supabaseAdmin
    .from('judges')
    .select(`
      id,
      judge_code,
      display_name,
      created_at,
      judge_assignments (round_id, team_id, teams (id, name))
    `)
    .order('judge_code', { ascending: true });

  if (error) throw error;
  return judges ?? [];
}

export async function createJudge(formData: {
  judgeCode: string;
  displayName: string;
}) {
  await verifyAdminCaller();
  const validated = JudgeSchema.parse(formData);

  const rawCode = validated.judgeCode.trim();
  const sanitizedCode = rawCode.toLowerCase().replace(/[^a-z0-9]/g, '');
  const derivedEmail = `${sanitizedCode}@judges.prayatna.local`;
  const tempPassword = generateReadablePassword(8);

  // 1. Create Auth user
  const { data: authUser, error: authError } =
    await supabaseAdmin.auth.admin.createUser({
      email: derivedEmail,
      password: tempPassword,
      email_confirm: true,
      app_metadata: { role: 'judge' },
      user_metadata: {
        display_name: validated.displayName.trim(),
        judge_code: rawCode,
      },
    });

  if (authError || !authUser.user) {
    throw new Error(authError?.message || 'Failed to create judge auth user');
  }

  // 2. Insert into judges table
  const { data: judgeRow, error: judgeError } = await supabaseAdmin
    .from('judges')
    .insert({
      id: authUser.user.id,
      judge_code: rawCode,
      display_name: validated.displayName.trim(),
    })
    .select()
    .single();

  if (judgeError) {
    // Rollback auth user
    await supabaseAdmin.auth.admin.deleteUser(authUser.user.id);
    throw judgeError;
  }

  revalidatePath('/admin/judges');
  revalidatePath('/admin');

  return {
    success: true,
    judge: judgeRow,
    credentials: {
      judgeCode: rawCode,
      displayName: validated.displayName.trim(),
      tempPassword,
    },
  };
}

export async function resetJudgePassword(judgeId: string) {
  await verifyAdminCaller();

  const newTempPassword = generateReadablePassword(8);

  const { error } = await supabaseAdmin.auth.admin.updateUserById(judgeId, {
    password: newTempPassword,
  });

  if (error) throw error;

  revalidatePath('/admin/judges');
  return { success: true, tempPassword: newTempPassword };
}

export async function deleteJudge(judgeId: string) {
  await verifyAdminCaller();

  // Deleting the auth user cascades to judges, judge_assignments, submissions, scores
  const { error } = await supabaseAdmin.auth.admin.deleteUser(judgeId);
  if (error) throw error;

  revalidatePath('/admin/judges');
  revalidatePath('/admin');
  return { success: true };
}

export async function assignJudgeTeams(data: {
  judgeId: string;
  roundId: string;
  teamIds: string[];
}) {
  await verifyAdminCaller();

  // 1. Delete existing assignments for this judge and round
  await supabaseAdmin
    .from('judge_assignments')
    .delete()
    .eq('judge_id', data.judgeId)
    .eq('round_id', data.roundId);

  // 2. Insert new assignments
  if (data.teamIds.length > 0) {
    const toInsert = data.teamIds.map((teamId) => ({
      judge_id: data.judgeId,
      roundId: data.roundId,
      team_id: teamId,
    }));

    const { error } = await supabaseAdmin.from('judge_assignments').insert(
      toInsert.map((item) => ({
        judge_id: item.judge_id,
        round_id: item.roundId,
        team_id: item.team_id,
      }))
    );

    if (error) throw error;
  }

  revalidatePath('/admin/judges');
  revalidatePath('/admin/scores');
  return { success: true };
}
