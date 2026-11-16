'use server';

import { supabaseAdmin, verifyAdminCaller } from '@/lib/supabaseAdmin';
import { revalidatePath } from 'next/cache';

export async function getRounds() {
  await verifyAdminCaller();

  const { data: rounds, error } = await supabaseAdmin
    .from('rounds')
    .select('*')
    .order('seq', { ascending: true });

  if (error) throw error;
  return rounds ?? [];
}

export async function getScoreMatrix(roundId: string) {
  await verifyAdminCaller();

  // 1. Fetch score matrix via PostgreSQL RPC
  const { data: matrixRows, error: matrixErr } = await supabaseAdmin.rpc(
    'admin_score_matrix',
    { p_round: roundId }
  );

  if (matrixErr) throw matrixErr;

  // 2. Fetch distinct judges in this round
  const { data: assignments, error: assignErr } = await supabaseAdmin
    .from('judge_assignments')
    .select(`
      judge_id,
      team_id,
      judges (id, judge_code, display_name)
    `)
    .eq('round_id', roundId);

  if (assignErr) throw assignErr;

  // 3. Fetch submissions status for this round
  const { data: submissions, error: subErr } = await supabaseAdmin
    .from('submissions')
    .select('judge_id, team_id, status, submitted_at')
    .eq('round_id', roundId);

  if (subErr) throw subErr;

  // Compute judge progress
  const judgeStatsMap = new Map<
    string,
    {
      judgeId: string;
      judgeCode: string;
      displayName: string;
      assigned: number;
      submitted: number;
    }
  >();

  const subMap = new Map<string, string>();
  for (const s of submissions ?? []) {
    subMap.set(`${s.judge_id}:${s.team_id}`, s.status);
  }

  for (const a of assignments ?? []) {
    const j = a.judges as unknown as { id: string; judge_code: string; display_name: string } | null;
    if (!j) continue;

    if (!judgeStatsMap.has(j.id)) {
      judgeStatsMap.set(j.id, {
        judgeId: j.id,
        judgeCode: j.judge_code,
        displayName: j.display_name,
        assigned: 0,
        submitted: 0,
      });
    }

    const stat = judgeStatsMap.get(j.id)!;
    stat.assigned++;
    const status = subMap.get(`${j.id}:${a.team_id}`);
    if (status === 'submitted') {
      stat.submitted++;
    }
  }

  const judgesList = Array.from(judgeStatsMap.values()).sort((a, b) =>
    a.judgeCode.localeCompare(b.judgeCode)
  );

  // Group matrix by team
  const teamsMap = new Map<
    string,
    {
      teamId: string;
      teamName: string;
      average: number | null;
      judgeScores: Record<
        string,
        {
          score: number | null;
          status: string; // 'submitted' | 'draft' | 'pending'
        }
      >;
    }
  >();

  let totalPending = 0;

  for (const row of matrixRows ?? []) {
    if (!teamsMap.has(row.team_id)) {
      teamsMap.set(row.team_id, {
        teamId: row.team_id,
        teamName: row.team_name,
        average: row.team_average,
        judgeScores: {},
      });
    }

    const teamEntry = teamsMap.get(row.team_id)!;
    teamEntry.judgeScores[row.judge_id] = {
      score: row.judge_score,
      status: row.submission_status || 'pending',
    };

    if (row.submission_status !== 'submitted') {
      totalPending++;
    }
  }

  const teamsRanked = Array.from(teamsMap.values()).sort((a, b) => {
    if (a.average === null) return 1;
    if (b.average === null) return -1;
    return b.average - a.average;
  });

  return {
    judges: judgesList,
    teams: teamsRanked,
    pendingSubmissionsCount: totalPending,
  };
}

export async function unlockJudgeSubmission(data: {
  judgeId: string;
  teamId: string;
  roundId: string;
}) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin.rpc('unlock_submission', {
    p_judge: data.judgeId,
    p_team: data.teamId,
    p_round: data.roundId,
  });

  if (error) throw error;

  revalidatePath('/admin/scores');
  return { success: true };
}

export async function publishRound(roundId: string) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin.rpc('publish_round', {
    p_round: roundId,
  });

  if (error) throw error;

  revalidatePath('/admin/scores');
  revalidatePath('/admin');
  return { success: true };
}

export async function unpublishRound(roundId: string) {
  await verifyAdminCaller();

  const { error } = await supabaseAdmin.rpc('unpublish_round', {
    p_round: roundId,
  });

  if (error) throw error;

  revalidatePath('/admin/scores');
  revalidatePath('/admin');
  return { success: true };
}

export async function getSubmissionBreakdown(data: {
  judgeId: string;
  teamId: string;
  roundId: string;
}) {
  await verifyAdminCaller();

  // 1. Fetch criteria for the round
  const { data: criteria, error: critErr } = await supabaseAdmin
    .from('criteria')
    .select('*')
    .eq('round_id', data.roundId)
    .order('seq', { ascending: true });

  if (critErr) throw critErr;

  // 2. Fetch scores and comments
  const { data: scores, error: scErr } = await supabaseAdmin
    .from('scores')
    .select('*')
    .eq('judge_id', data.judgeId)
    .eq('team_id', data.teamId)
    .eq('round_id', data.roundId);

  if (scErr) throw scErr;

  // 3. Fetch submission status
  const { data: sub } = await supabaseAdmin
    .from('submissions')
    .select('status, submitted_at')
    .eq('judge_id', data.judgeId)
    .eq('team_id', data.teamId)
    .eq('round_id', data.roundId)
    .maybeSingle();

  const scoreMap = new Map((scores ?? []).map((s) => [s.criterion_id, s]));

  const breakdown = (criteria ?? []).map((cr) => {
    const sc = scoreMap.get(cr.id);
    return {
      criterionId: cr.id,
      name: cr.name,
      maxPoints: Number(cr.max_points),
      weight: Number(cr.weight),
      value: sc ? Number(sc.value) : null,
      comment: sc?.comment || null,
    };
  });

  return {
    status: sub?.status || 'pending',
    submittedAt: sub?.submitted_at || null,
    criteria: breakdown,
  };
}
