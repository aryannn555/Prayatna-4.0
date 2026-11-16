'use client';

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
  Suspense,
} from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { JudgeHeader } from '@/components/JudgeHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import {
  saveDraftLocally,
  getDraftLocally,
  markDraftSynced,
  getAllPendingDrafts,
} from '@/lib/judgeOfflineSync';
import {
  MapPin,
  Tag,
  Lock,
  CheckCircle2,
  AlertCircle,
  WifiOff,
  Plus,
  Minus,
  RotateCw,
  Send,
  MessageSquare,
  ShieldAlert,
  ArrowLeft,
} from 'lucide-react';

interface CriterionItem {
  id: string;
  name: string;
  max_points: number;
  weight: number;
  seq: number;
}

interface TeamMeta {
  id: string;
  name: string;
  room: string | null;
  track: string | null;
}

interface AssignedTeamOption {
  teamId: string;
  name: string;
  status: 'not_started' | 'draft' | 'submitted';
}

function JudgeScoringContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const teamId = (params?.teamId as string) || '';
  const roundParam = searchParams.get('round');

  const [judgeId, setJudgeId] = useState<string>('');
  const [judgeCode, setJudgeCode] = useState<string>('...');
  const [displayName, setDisplayName] = useState<string>('');

  const [activeRoundId, setActiveRoundId] = useState<string>(roundParam || '');
  const [teamMeta, setTeamMeta] = useState<TeamMeta | null>(null);
  const [assignedTeams, setAssignedTeams] = useState<AssignedTeamOption[]>([]);
  const [criteria, setCriteria] = useState<CriterionItem[]>([]);

  // Scoring state: criterionId -> { value: number, comment: string }
  const [scores, setScores] = useState<
    Record<string, { value: number; comment: string }>
  >({});

  // Submission state
  const [submissionStatus, setSubmissionStatus] = useState<
    'not_started' | 'draft' | 'submitted'
  >('not_started');
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);

  // Autosave status: 'idle' | 'saving' | 'saved' | 'offline'
  const [autosaveStatus, setAutosaveStatus] = useState<
    'idle' | 'saving' | 'saved' | 'offline'
  >('idle');
  const [lastSavedTime, setLastSavedTime] = useState<Date | null>(null);

  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isAccessDenied, setIsAccessDenied] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  // Debounce timer ref
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialLoadRef = useRef(true);

  // 1. Initial Load & Auth Check
  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setIsAccessDenied(false);
      const supabase = createClient();

      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();

      if (userErr || !user) {
        setSessionExpired(true);
        setIsLoading(false);
        return;
      }

      setJudgeId(user.id);

      // Judge profile
      const { data: rawJudgeProfile } = await supabase
        .from('judges')
        .select('id, judge_code, display_name')
        .eq('id', user.id)
        .maybeSingle();

      const jProfile = rawJudgeProfile as unknown as {
        id: string;
        judge_code: string;
        display_name: string;
      } | null;

      if (jProfile) {
        setJudgeCode(jProfile.judge_code);
        setDisplayName(jProfile.display_name);
      } else {
        setJudgeCode(user.user_metadata?.judge_code || 'J-00');
        setDisplayName(user.user_metadata?.display_name || '');
      }

      // Determine round ID
      let roundId = activeRoundId;
      if (!roundId) {
        const { data: rData } = await supabase
          .from('rounds')
          .select('id')
          .order('seq', { ascending: true })
          .limit(1)
          .maybeSingle();
        const firstRound = rData as unknown as { id: string } | null;
        if (firstRound) {
          roundId = firstRound.id;
          setActiveRoundId(roundId);
        }
      }

      if (!roundId) {
        setIsLoading(false);
        return;
      }

      // 2. Verify Assignment (Security check: judge must be assigned to team in round)
      const { data: myAssignments } = await supabase
        .from('judge_assignments')
        .select(`
          team_id,
          teams (id, name, room, track)
        `)
        .eq('judge_id', user.id)
        .eq('round_id', roundId);

      const typedAssignments = (myAssignments as unknown as {
        team_id: string;
        teams: {
          id: string;
          name: string;
          room: string | null;
          track: string | null;
        } | null;
      }[]) || [];

      const allAssigned = typedAssignments.map((a) => {
        const t = a.teams;
        return {
          teamId: t?.id || a.team_id,
          name: t?.name || 'Unknown Team',
          status: 'not_started' as const,
        };
      });

      setAssignedTeams(allAssigned);

      const currentTeamAssignment = typedAssignments.find(
        (a) => a.team_id === teamId
      );

      if (!currentTeamAssignment) {
        // Judge is not assigned to this team!
        setIsAccessDenied(true);
        setIsLoading(false);
        return;
      }

      const teamObj = currentTeamAssignment.teams as TeamMeta | null;
      setTeamMeta(teamObj);

      // 3. Fetch Criteria for the round
      const { data: critData, error: critErr } = await supabase
        .from('criteria')
        .select('id, name, max_points, weight, seq')
        .eq('round_id', roundId)
        .order('seq', { ascending: true });

      if (critErr) throw critErr;
      const sortedCriteria = (critData as unknown as CriterionItem[]) || [];
      setCriteria(sortedCriteria);

      // 4. Fetch Submission Status
      const { data: rawSubData } = await supabase
        .from('submissions')
        .select('status, submitted_at')
        .eq('judge_id', user.id)
        .eq('round_id', roundId)
        .eq('team_id', teamId)
        .maybeSingle();

      const subData = rawSubData as unknown as {
        status: 'draft' | 'submitted';
        submitted_at: string | null;
      } | null;

      const isAlreadySubmitted = subData?.status === 'submitted';
      setSubmissionStatus(isAlreadySubmitted ? 'submitted' : 'draft');
      setSubmittedAt(subData?.submitted_at || null);

      // 5. Fetch Existing Scores from Supabase
      const { data: rawScoreRows } = await supabase
        .from('scores')
        .select('criterion_id, value, comment')
        .eq('judge_id', user.id)
        .eq('round_id', roundId)
        .eq('team_id', teamId);

      const scoreRows = (rawScoreRows as unknown as {
        criterion_id: string;
        value: number;
        comment: string | null;
      }[]) || [];

      // 6. Check Local IndexedDB Draft
      const localDraft = await getDraftLocally(user.id, roundId, teamId);

      // Merge: local draft takes precedence if newer and un-submitted
      const initialScores: Record<string, { value: number; comment: string }> =
        {};

      for (const c of sortedCriteria) {
        // default value: 0
        initialScores[c.id] = { value: 0, comment: '' };
      }

      if (scoreRows && scoreRows.length > 0) {
        for (const sr of scoreRows) {
          initialScores[sr.criterion_id] = {
            value: Number(sr.value),
            comment: sr.comment || '',
          };
        }
      }

      if (!isAlreadySubmitted && localDraft?.scores) {
        for (const [cId, entry] of Object.entries(localDraft.scores)) {
          initialScores[cId] = {
            value: entry.value,
            comment: entry.comment || '',
          };
        }
      }

      setScores(initialScores);
      if (scoreRows && scoreRows.length > 0) {
        setAutosaveStatus('saved');
      }
      isInitialLoadRef.current = false;
    } catch (err: unknown) {
      if ((err as Error)?.message?.includes('JWT') || (err as Error)?.message?.includes('auth')) {
        setSessionExpired(true);
      }
    } finally {
      setIsLoading(false);
    }
  }, [activeRoundId, teamId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Network sync listener
  useEffect(() => {
    const handleOnline = async () => {
      setAutosaveStatus('saving');
      try {
        const pending = await getAllPendingDrafts();
        const supabase = createClient();
        for (const p of pending) {
          for (const [cId, item] of Object.entries(p.scores)) {
            await (supabase.from('scores') as any).upsert(
              {
                judge_id: p.judgeId,
                round_id: p.roundId,
                team_id: p.teamId,
                criterion_id: cId,
                value: item.value,
                comment: item.comment || null,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'judge_id,team_id,criterion_id' }
            );
          }
          await (supabase.from('submissions') as any).upsert(
            {
              judge_id: p.judgeId,
              round_id: p.roundId,
              team_id: p.teamId,
              status: 'draft',
            },
            { onConflict: 'judge_id,team_id,round_id' }
          );
          await markDraftSynced(p.key);
        }
        setAutosaveStatus('saved');
        setLastSavedTime(new Date());
      } catch {
        setAutosaveStatus('offline');
      }
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  // 2. Autosave Engine with 600ms Debounce
  const executeAutosave = useCallback(
    async (
      latestScores: Record<string, { value: number; comment: string }>
    ) => {
      if (!judgeId || !activeRoundId || !teamId) return;
      if (submissionStatus === 'submitted') return; // Cannot edit once submitted

      setAutosaveStatus('saving');

      const draftRecord = {
        key: `${judgeId}:${activeRoundId}:${teamId}`,
        judgeId,
        roundId: activeRoundId,
        teamId,
        scores: latestScores,
        updatedAt: Date.now(),
        syncPending: true,
      };

      // 1. Save in local IndexedDB first (guarantees zero data loss)
      await saveDraftLocally(draftRecord);

      // 2. If online, sync to Supabase (RLS check enforced)
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setAutosaveStatus('offline');
        return;
      }

      try {
        const supabase = createClient();

        // Upsert draft scores
        const scoreUpserts = Object.entries(latestScores).map(
          ([criterionId, entry]) =>
            (supabase.from('scores') as any).upsert(
              {
                judge_id: judgeId,
                round_id: activeRoundId,
                team_id: teamId,
                criterion_id: criterionId,
                value: entry.value,
                comment: entry.comment.trim() || null,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'judge_id,team_id,criterion_id' }
            )
        );

        // Also ensure a 'draft' submission row exists
        const submissionUpsert = (supabase.from('submissions') as any).upsert(
          {
            judge_id: judgeId,
            round_id: activeRoundId,
            team_id: teamId,
            status: 'draft',
          },
          { onConflict: 'judge_id,team_id,round_id' }
        );

        const results = await Promise.all([...scoreUpserts, submissionUpsert]);
        const hasError = results.some((r) => r.error !== null);

        if (hasError) {
          setAutosaveStatus('offline');
        } else {
          await markDraftSynced(draftRecord.key);
          setAutosaveStatus('saved');
          setLastSavedTime(new Date());
        }
      } catch (err: unknown) {
        if ((err as Error)?.message?.includes('JWT') || (err as Error)?.message?.includes('auth')) {
          setSessionExpired(true);
        }
        setAutosaveStatus('offline');
      }
    },
    [judgeId, activeRoundId, teamId, submissionStatus]
  );

  // Trigger debounced autosave on score change
  const handleScoreChange = (
    criterionId: string,
    newValue: number,
    commentText?: string
  ) => {
    if (submissionStatus === 'submitted') return;

    setScores((prev) => {
      const existing = prev[criterionId] || { value: 0, comment: '' };
      const updated = {
        ...prev,
        [criterionId]: {
          value: Math.max(0, newValue),
          comment: commentText !== undefined ? commentText : existing.comment,
        },
      };

      if (!isInitialLoadRef.current) {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }
        setAutosaveStatus('saving');
        debounceTimerRef.current = setTimeout(() => {
          void executeAutosave(updated);
        }, 600);
      }

      return updated;
    });
  };

  // Step increments
  const handleStep = (
    criterion: CriterionItem,
    direction: 'increment' | 'decrement'
  ) => {
    if (submissionStatus === 'submitted') return;

    const curr = scores[criterion.id]?.value ?? 0;
    const step = 1;
    let next = direction === 'increment' ? curr + step : curr - step;
    next = Math.max(0, Math.min(criterion.max_points, next));

    handleScoreChange(criterion.id, next);
  };

  // Calculations: Live total points
  const liveTotal = useMemo(() => {
    let total = 0;
    for (const c of criteria) {
      const val = scores[c.id]?.value ?? 0;
      total += val * Number(c.weight);
    }
    return total;
  }, [criteria, scores]);

  const maxPossibleTotal = useMemo(() => {
    let total = 0;
    for (const c of criteria) {
      total += Number(c.max_points) * Number(c.weight);
    }
    return total;
  }, [criteria]);

  // 3. Submit Evaluation Flow
  const handleOpenSubmit = () => {
    setValidationError(null);

    // Validate that every criterion is scored
    for (const c of criteria) {
      const entry = scores[c.id];
      if (!entry || entry.value === undefined || entry.value === null) {
        setValidationError(`Please score "${c.name}" before submitting.`);
        return;
      }
    }

    setConfirmModalOpen(true);
  };

  const handleConfirmSubmit = async () => {
    if (!judgeId || !activeRoundId || !teamId) return;

    try {
      setIsSubmitting(true);
      const supabase = createClient();

      // 1. Flush any pending scores first
      for (const c of criteria) {
        const entry = scores[c.id] || { value: 0, comment: '' };
        const { error: scErr } = await (supabase.from('scores') as any).upsert(
          {
            judge_id: judgeId,
            round_id: activeRoundId,
            team_id: teamId,
            criterion_id: c.id,
            value: entry.value,
            comment: entry.comment.trim() || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'judge_id,team_id,criterion_id' }
        );
        if (scErr) throw scErr;
      }

      // 2. Set submission status to submitted
      const nowIso = new Date().toISOString();
      const { error: subErr } = await (supabase.from('submissions') as any).upsert(
        {
          judge_id: judgeId,
          round_id: activeRoundId,
          team_id: teamId,
          status: 'submitted',
          submitted_at: nowIso,
        },
        { onConflict: 'judge_id,team_id,round_id' }
      );

      if (subErr) throw subErr;

      // 3. Mark locally as synced and submitted
      await markDraftSynced(`${judgeId}:${activeRoundId}:${teamId}`);
      setSubmissionStatus('submitted');
      setSubmittedAt(nowIso);
      setConfirmModalOpen(false);
    } catch (err: unknown) {
      setValidationError(
        (err as Error)?.message || 'Failed to submit evaluation.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // If Access Denied (team not assigned to judge)
  if (isAccessDenied) {
    return (
      <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-danger/10 text-danger flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-ink">Access Denied</h2>
          <p className="text-sm text-muted">
            You are not assigned to evaluate this team in this round. Judges can only access and evaluate their assigned teams.
          </p>
          <div className="pt-2">
            <Link href="/judge">
              <Button variant="primary" className="w-full">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Return to Assigned Teams
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const isLocked = submissionStatus === 'submitted';

  return (
    <div className="min-h-screen bg-bg pb-32">
      <JudgeHeader
        judgeCode={judgeCode}
        displayName={displayName}
        submittedCount={isLocked ? 1 : 0}
        totalAssigned={assignedTeams.length}
        backHref="/judge"
      />

      <main className="max-w-3xl mx-auto p-4 sm:p-6 space-y-5">
        {/* Session Expired Banner */}
        {sessionExpired && (
          <div className="p-4 bg-danger/10 border border-danger/20 rounded-card flex items-center justify-between gap-3 text-sm text-danger">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>
                Your session has expired. Your scores have been safely saved on this device. Please sign in again.
              </span>
            </div>
            <Link href="/login">
              <Button variant="danger" size="sm">
                Sign In
              </Button>
            </Link>
          </div>
        )}

        {/* Assigned Team Jump Chips */}
        {assignedTeams.length > 1 && (
          <div className="overflow-x-auto pb-1">
            <div className="flex items-center gap-2 min-w-max">
              <span className="text-xs font-semibold text-muted uppercase tracking-wider mr-1">
                Jump to:
              </span>
              {assignedTeams.map((t) => {
                const isCurrent = t.teamId === teamId;
                return (
                  <Link
                    key={t.teamId}
                    href={`/judge/team/${t.teamId}${
                      activeRoundId ? `?round=${activeRoundId}` : ''
                    }`}
                  >
                    <button
                      className={`px-3 py-1.5 rounded-pill text-xs font-semibold transition-all ${
                        isCurrent
                          ? 'bg-accent text-white shadow-xs'
                          : 'bg-white border border-line text-ink hover:bg-accentSoft hover:text-accent'
                      }`}
                    >
                      {t.name}
                    </button>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Team Banner Card */}
        <Card className="p-5 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-ink">
                  {teamMeta?.name || 'Loading Team...'}
                </h1>
                {isLocked ? (
                  <Badge variant="success">Submitted</Badge>
                ) : (
                  <Badge variant="warning">In Progress</Badge>
                )}
              </div>

              <div className="flex items-center gap-2 mt-1.5 text-xs text-muted flex-wrap">
                {teamMeta?.room && (
                  <span className="inline-flex items-center gap-1 bg-bg px-2.5 py-1 rounded-small border border-line">
                    <MapPin className="w-3 h-3 text-muted" />
                    <span>Room: {teamMeta.room}</span>
                  </span>
                )}
                {teamMeta?.track && (
                  <span className="inline-flex items-center gap-1 bg-bg px-2.5 py-1 rounded-small border border-line">
                    <Tag className="w-3 h-3 text-muted" />
                    <span>Track: {teamMeta.track}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Status Indicator */}
            <div className="flex items-center gap-2 text-xs">
              {isLocked ? (
                <div className="flex items-center gap-1.5 text-success font-semibold bg-successSoft px-3 py-1.5 rounded-pill">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Evaluation Locked</span>
                </div>
              ) : autosaveStatus === 'saving' ? (
                <div className="flex items-center gap-1.5 text-muted">
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving draft...</span>
                </div>
              ) : autosaveStatus === 'offline' ? (
                <div className="flex items-center gap-1.5 text-[#8A5A00] font-medium bg-[#FFF3D6] px-2.5 py-1 rounded-pill">
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>Offline - will sync</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-success font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Draft saved just now</span>
                </div>
              )}
            </div>
          </div>

          {/* Locked Notification Banner */}
          {isLocked && (
            <div className="mt-4 p-3 bg-bg border border-line rounded-small flex items-start gap-2.5 text-xs text-muted">
              <Lock className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <span>
                Your score sheet was submitted on{' '}
                <strong>
                  {submittedAt ? new Date(submittedAt).toLocaleTimeString() : 'record'}
                </strong>
                . All inputs are locked to preserve scoring integrity. Only an administrator can unlock this submission if corrections are required.
              </span>
            </div>
          )}
        </Card>

        {/* Validation Error Banner */}
        {validationError && (
          <div className="p-3 bg-danger/10 border border-danger/20 rounded-small flex items-center gap-2 text-xs text-danger">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Criteria Evaluation List */}
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-40 bg-white border border-line rounded-card animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {criteria.map((criterion, idx) => {
              const currentScore = scores[criterion.id]?.value ?? 0;
              const currentComment = scores[criterion.id]?.comment ?? '';

              return (
                <Card key={criterion.id} className="p-5 bg-white space-y-4">
                  {/* Criterion Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-accent">
                          #{idx + 1}
                        </span>
                        <h3 className="font-bold text-base text-ink">
                          {criterion.name}
                        </h3>
                      </div>
                      <span className="text-xs text-muted">
                        Weight: {criterion.weight}x
                      </span>
                    </div>

                    {/* Numeric Score Tag */}
                    <div className="flex items-baseline gap-1 bg-accentSoft text-accent px-3 py-1.5 rounded-card border border-accentBorder">
                      <span className="text-xl font-bold">
                        {currentScore.toFixed(criterion.max_points <= 10 ? 1 : 0)}
                      </span>
                      <span className="text-xs text-muted">
                        / {criterion.max_points}
                      </span>
                    </div>
                  </div>

                  {/* Slider & Stepper Controls */}
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center gap-3">
                      {/* Minus Stepper */}
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isLocked || currentScore <= 0}
                        onClick={() => handleStep(criterion, 'decrement')}
                        className="h-11 w-11 p-0 shrink-0 min-w-[44px]"
                        aria-label="Decrease score"
                      >
                        <Minus className="w-5 h-5" />
                      </Button>

                      {/* Touch Range Slider */}
                      <input
                        type="range"
                        min={0}
                        max={criterion.max_points}
                        step={0.5}
                        disabled={isLocked}
                        value={currentScore}
                        onChange={(e) =>
                          handleScoreChange(
                            criterion.id,
                            parseFloat(e.target.value) || 0
                          )
                        }
                        className="w-full h-3 bg-line rounded-lg appearance-none cursor-pointer accent-accent disabled:opacity-40"
                      />

                      {/* Plus Stepper */}
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isLocked || currentScore >= criterion.max_points}
                        onClick={() => handleStep(criterion, 'increment')}
                        className="h-11 w-11 p-0 shrink-0 min-w-[44px]"
                        aria-label="Increase score"
                      >
                        <Plus className="w-5 h-5" />
                      </Button>
                    </div>
                  </div>

                  {/* Optional Comment Input */}
                  <div className="pt-1">
                    <div className="flex items-center gap-1.5 text-xs text-muted mb-1.5">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Judge notes & feedback (optional)</span>
                    </div>
                    <textarea
                      rows={2}
                      disabled={isLocked}
                      value={currentComment}
                      onChange={(e) =>
                        handleScoreChange(
                          criterion.id,
                          currentScore,
                          e.target.value
                        )
                      }
                      placeholder="Add specific observations, strengths, or areas of improvement..."
                      className="w-full px-3 py-2 bg-bg border border-line rounded-small text-ink text-xs focus:outline-none focus:border-accent disabled:opacity-50"
                    />
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      {/* Sticky Bottom Evaluation Bar */}
      <div className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-line p-4 z-20">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
              Live Evaluation Total
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-ink">
                {liveTotal.toFixed(1)}
              </span>
              <span className="text-xs text-muted">
                / {maxPossibleTotal} pts
              </span>
            </div>
          </div>

          <div>
            {isLocked ? (
              <Button
                variant="secondary"
                disabled
                size="lg"
                className="opacity-90 font-semibold"
              >
                <Lock className="w-4 h-4 mr-2" />
                Scores Submitted
              </Button>
            ) : (
              <Button
                variant="primary"
                size="lg"
                onClick={handleOpenSubmit}
                disabled={isLoading || criteria.length === 0}
                className="shadow-sm"
              >
                <Send className="w-4 h-4 mr-2" />
                Submit Scores
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Submit Confirmation Modal */}
      <Modal
        isOpen={confirmModalOpen}
        onClose={() => setConfirmModalOpen(false)}
        title="Confirm Evaluation Submission"
        subtitle={`Please verify scores for ${teamMeta?.name || 'this team'} before final submission.`}
      >
        <div className="space-y-4">
          <div className="border border-line rounded-small overflow-hidden divide-y divide-line">
            {criteria.map((c) => {
              const val = scores[c.id]?.value ?? 0;
              return (
                <div
                  key={c.id}
                  className="p-3 flex items-center justify-between text-xs"
                >
                  <span className="font-medium text-ink">{c.name}</span>
                  <span className="font-bold text-ink">
                    {val.toFixed(1)} / {c.max_points}
                  </span>
                </div>
              );
            })}
            <div className="p-3 bg-bg flex items-center justify-between font-bold text-sm text-ink">
              <span>Final Total Score</span>
              <span className="text-accent text-base">
                {liveTotal.toFixed(1)} / {maxPossibleTotal}
              </span>
            </div>
          </div>

          <div className="p-3 bg-accentSoft border border-accentBorder rounded-small text-xs text-accent">
            <strong>Locking Notice:</strong> Once submitted, your evaluation will be locked and cannot be edited unless unlocked by a hackathon administrator.
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmModalOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={isSubmitting}
              onClick={handleConfirmSubmit}
            >
              Confirm & Submit
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function JudgeScoringPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-bg flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-accent border-t-transparent animate-spin" />
        </div>
      }
    >
      <JudgeScoringContent />
    </Suspense>
  );
}
