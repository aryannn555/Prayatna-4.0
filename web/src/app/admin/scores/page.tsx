'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AdminHeader } from '@/components/AdminHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/Table';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/ToastProvider';
import {
  getRounds,
  getScoreMatrix,
  unlockJudgeSubmission,
  publishRound,
  unpublishRound,
  getSubmissionBreakdown,
} from '@/lib/actions/scores';
import Papa from 'papaparse';
import {
  Download,
  Globe,
  GlobeLock,
  LockOpen,
  Award,
  AlertTriangle,
  RotateCw,
} from 'lucide-react';

interface RoundItem {
  id: string;
  name: string;
  seq: number;
  is_published: boolean;
}

interface JudgeInfo {
  judgeId: string;
  judgeCode: string;
  displayName: string;
  assigned: number;
  submitted: number;
}

interface TeamRow {
  teamId: string;
  teamName: string;
  average: number | null;
  judgeScores: Record<
    string,
    {
      score: number | null;
      status: string;
    }
  >;
}

interface CriterionBreakdown {
  criterionId: string;
  name: string;
  maxPoints: number;
  weight: number;
  value: number | null;
  comment: string | null;
}

export default function AdminScoresPage() {
  const { showToast } = useToast();

  const [rounds, setRounds] = useState<RoundItem[]>([]);
  const [selectedRoundId, setSelectedRoundId] = useState<string>('');
  const [isLoadingRounds, setIsLoadingRounds] = useState(true);

  // Matrix data
  const [judges, setJudges] = useState<JudgeInfo[]>([]);
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isLoadingMatrix, setIsLoadingMatrix] = useState(false);

  // Modals & Dialogs
  const [breakdownModalOpen, setBreakdownModalOpen] = useState(false);
  const [breakdownLoading, setBreakdownLoading] = useState(false);
  const [selectedCell, setSelectedCell] = useState<{
    judgeId: string;
    judgeCode: string;
    judgeName: string;
    teamId: string;
    teamName: string;
    roundId: string;
    status: string;
  } | null>(null);
  const [cellBreakdown, setCellBreakdown] = useState<{
    status: string;
    submittedAt: string | null;
    criteria: CriterionBreakdown[];
  } | null>(null);

  // Confirm dialogs
  const [unlockTarget, setUnlockTarget] = useState<{
    judgeId: string;
    judgeCode: string;
    teamId: string;
    teamName: string;
    roundId: string;
  } | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);

  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const [unpublishDialogOpen, setUnpublishDialogOpen] = useState(false);
  const [isUnpublishing, setIsUnpublishing] = useState(false);

  // Load rounds
  const loadRounds = useCallback(async () => {
    try {
      setIsLoadingRounds(true);
      const data = await getRounds();
      setRounds(data as RoundItem[]);
      if (data.length > 0 && !selectedRoundId) {
        setSelectedRoundId(data[0].id);
      }
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to load rounds', 'error');
    } finally {
      setIsLoadingRounds(false);
    }
  }, [selectedRoundId, showToast]);

  useEffect(() => {
    loadRounds();
  }, [loadRounds]);

  // Load matrix for selected round
  const loadMatrix = useCallback(async () => {
    if (!selectedRoundId) return;
    try {
      setIsLoadingMatrix(true);
      const data = await getScoreMatrix(selectedRoundId);
      setJudges(data.judges);
      setTeams(data.teams);
      setPendingCount(data.pendingSubmissionsCount);
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to load score matrix', 'error');
    } finally {
      setIsLoadingMatrix(false);
    }
  }, [selectedRoundId, showToast]);

  useEffect(() => {
    if (selectedRoundId) {
      loadMatrix();
    }
  }, [selectedRoundId, loadMatrix]);

  const activeRound = useMemo(
    () => rounds.find((r) => r.id === selectedRoundId),
    [rounds, selectedRoundId]
  );

  // Cell click handler: view breakdown
  const handleCellClick = async (
    judge: JudgeInfo,
    team: TeamRow,
    status: string
  ) => {
    setSelectedCell({
      judgeId: judge.judgeId,
      judgeCode: judge.judgeCode,
      judgeName: judge.displayName,
      teamId: team.teamId,
      teamName: team.teamName,
      roundId: selectedRoundId,
      status,
    });
    setBreakdownModalOpen(true);
    setBreakdownLoading(true);

    try {
      const data = await getSubmissionBreakdown({
        judgeId: judge.judgeId,
        teamId: team.teamId,
        roundId: selectedRoundId,
      });
      setCellBreakdown(data);
    } catch (err: unknown) {
      showToast(
        (err as Error).message || 'Failed to load criteria breakdown',
        'error'
      );
      setBreakdownModalOpen(false);
    } finally {
      setBreakdownLoading(false);
    }
  };

  // Unlock submission
  const handleUnlockConfirm = async () => {
    if (!unlockTarget) return;
    try {
      setIsUnlocking(true);
      await unlockJudgeSubmission({
        judgeId: unlockTarget.judgeId,
        teamId: unlockTarget.teamId,
        roundId: unlockTarget.roundId,
      });
      showToast(
        `Submission unlocked for ${unlockTarget.judgeCode} on ${unlockTarget.teamName}`,
        'success'
      );
      setUnlockTarget(null);
      setBreakdownModalOpen(false);
      await loadMatrix();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to unlock submission', 'error');
    } finally {
      setIsUnlocking(false);
    }
  };

  // Publish round
  const handlePublishConfirm = async () => {
    if (!selectedRoundId) return;
    try {
      setIsPublishing(true);
      await publishRound(selectedRoundId);
      showToast('Leaderboard snapshot published successfully', 'success');
      setPublishDialogOpen(false);
      await loadRounds();
      await loadMatrix();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to publish round', 'error');
    } finally {
      setIsPublishing(false);
    }
  };

  // Unpublish round
  const handleUnpublishConfirm = async () => {
    if (!selectedRoundId) return;
    try {
      setIsUnpublishing(true);
      await unpublishRound(selectedRoundId);
      showToast('Leaderboard unpublished', 'success');
      setUnpublishDialogOpen(false);
      await loadRounds();
      await loadMatrix();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to unpublish round', 'error');
    } finally {
      setIsUnpublishing(false);
    }
  };

  // Export Matrix CSV
  const handleExportCSV = () => {
    if (!activeRound) return;

    const headers = [
      'Rank',
      'Team Name',
      ...judges.map((j) => `${j.judgeCode} (${j.displayName})`),
      'Team Average',
    ];

    const rows = teams.map((t, idx) => {
      const judgeVals = judges.map((j) => {
        const sc = t.judgeScores[j.judgeId];
        if (!sc || sc.score === null) return sc?.status === 'draft' ? 'Draft' : 'Pending';
        return sc.score.toFixed(1);
      });

      return [
        idx + 1,
        t.teamName,
        ...judgeVals,
        t.average !== null ? t.average.toFixed(1) : 'N/A',
      ];
    });

    const csv = Papa.unparse({
      fields: headers,
      data: rows,
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `prayatna_scores_${activeRound.name.toLowerCase().replace(/\s+/g, '_')}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <AdminHeader
        title="Scores Matrix"
        subtitle="Review judge evaluations, unlock submissions, and publish leaderboard snapshots."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={loadMatrix}
              disabled={isLoadingMatrix || !selectedRoundId}
            >
              <RotateCw
                className={`w-4 h-4 mr-1.5 ${isLoadingMatrix ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportCSV}
              disabled={teams.length === 0}
            >
              <Download className="w-4 h-4 mr-1.5" />
              Export CSV
            </Button>
          </div>
        }
      />

      <div className="p-8 space-y-6">
        {/* Round Selector Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-card border border-line">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider mr-2">
              Round:
            </span>
            {isLoadingRounds ? (
              <div className="flex gap-2">
                <div className="h-9 w-24 bg-line animate-pulse rounded-pill" />
                <div className="h-9 w-24 bg-line animate-pulse rounded-pill" />
              </div>
            ) : rounds.length === 0 ? (
              <span className="text-sm text-muted">No rounds configured</span>
            ) : (
              rounds.map((round) => (
                <button
                  key={round.id}
                  onClick={() => setSelectedRoundId(round.id)}
                  className={`px-4 py-1.5 rounded-pill text-sm font-medium transition-colors ${
                    selectedRoundId === round.id
                      ? 'bg-accent text-white shadow-sm'
                      : 'bg-bg text-ink hover:bg-accentSoft hover:text-accent'
                  }`}
                >
                  {round.name}
                </button>
              ))
            )}
          </div>

          {activeRound && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted">Status:</span>
                {activeRound.is_published ? (
                  <Badge variant="live">Live on app</Badge>
                ) : (
                  <Badge variant="neutral">Not live</Badge>
                )}
              </div>

              {activeRound.is_published ? (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setUnpublishDialogOpen(true)}
                >
                  <GlobeLock className="w-4 h-4 mr-1.5" />
                  Unpublish Leaderboard
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setPublishDialogOpen(true)}
                >
                  <Globe className="w-4 h-4 mr-1.5" />
                  Publish Leaderboard
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Judge Progress Cards */}
        {judges.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">
              Judge Progress
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
              {judges.map((j) => {
                const percent =
                  j.assigned > 0 ? Math.round((j.submitted / j.assigned) * 100) : 0;
                const isComplete = j.assigned > 0 && j.submitted === j.assigned;

                return (
                  <Card key={j.judgeId} className="p-3 bg-white">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-ink">
                        {j.judgeCode}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          isComplete ? 'text-success' : 'text-warning'
                        }`}
                      >
                        {j.submitted} / {j.assigned}
                      </span>
                    </div>
                    <div className="text-[11px] text-muted truncate mb-2">
                      {j.displayName}
                    </div>
                    <div className="w-full bg-line rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isComplete ? 'bg-success' : 'bg-warning'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Score Matrix Table */}
        <Card className="overflow-hidden">
          {isLoadingMatrix ? (
            <div className="p-6">
              <TableSkeleton columns={Math.max(4, judges.length + 3)} rows={6} />
            </div>
          ) : teams.length === 0 ? (
            <EmptyState
              icon={<Award className="w-12 h-12 text-muted" />}
              title="No scores recorded yet"
              description="Assigned judges will submit team scores for this round. Once submitted, scores will appear here in real time."
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16 text-center">Rank</TableHead>
                    <TableHead className="min-w-[180px]">Team Name</TableHead>
                    {judges.map((j) => (
                      <TableHead key={j.judgeId} className="text-center min-w-[100px]">
                        <div>{j.judgeCode}</div>
                        <div className="text-[10px] font-normal text-muted truncate max-w-[90px]">
                          {j.displayName}
                        </div>
                      </TableHead>
                    ))}
                    <TableHead className="text-right min-w-[120px]">
                      Team Average
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teams.map((team, idx) => (
                    <TableRow key={team.teamId}>
                      <TableCell className="text-center font-bold text-muted">
                        #{idx + 1}
                      </TableCell>
                      <TableCell className="font-semibold text-ink">
                        {team.teamName}
                      </TableCell>
                      {judges.map((j) => {
                        const cell = team.judgeScores[j.judgeId];
                        const status = cell?.status || 'pending';
                        const score = cell?.score;

                        return (
                          <TableCell key={j.judgeId} className="text-center p-2">
                            <button
                              type="button"
                              onClick={() => handleCellClick(j, team, status)}
                              className="w-full py-1.5 px-2 rounded-small text-xs font-medium transition hover:ring-1 hover:ring-accent flex items-center justify-center cursor-pointer"
                              title={`View ${j.judgeCode} criteria breakdown for ${team.teamName}`}
                            >
                              {status === 'submitted' && score !== null ? (
                                <span className="font-bold text-ink">
                                  {score.toFixed(1)}
                                </span>
                              ) : status === 'draft' ? (
                                <Badge variant="warning">Draft</Badge>
                              ) : (
                                <Badge variant="neutral">Pending</Badge>
                              )}
                            </button>
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-right">
                        {team.average !== null ? (
                          <span className="font-bold text-accent text-base">
                            {team.average.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-muted text-xs">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </div>

      {/* Criteria Breakdown Modal */}
      <Modal
        isOpen={breakdownModalOpen}
        onClose={() => setBreakdownModalOpen(false)}
        title={
          selectedCell
            ? `${selectedCell.judgeCode} Evaluation: ${selectedCell.teamName}`
            : 'Evaluation Breakdown'
        }
        subtitle={
          selectedCell
            ? `Judge: ${selectedCell.judgeName} • Status: ${selectedCell.status.toUpperCase()}`
            : undefined
        }
      >
        {breakdownLoading ? (
          <div className="py-8 text-center text-muted text-sm">
            Loading evaluation details...
          </div>
        ) : !cellBreakdown ? (
          <div className="py-8 text-center text-muted text-sm">
            No evaluation data available.
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <span className="text-xs text-muted">Submission State:</span>
                <span className="ml-2 font-semibold text-ink uppercase text-xs">
                  {cellBreakdown.status}
                </span>
              </div>
              {cellBreakdown.submittedAt && (
                <div className="text-xs text-muted">
                  Submitted at: {new Date(cellBreakdown.submittedAt).toLocaleTimeString()}
                </div>
              )}
            </div>

            {/* Criteria table */}
            <div className="border border-line rounded-small overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Criterion</TableHead>
                    <TableHead className="w-20 text-center">Max</TableHead>
                    <TableHead className="w-20 text-center">Weight</TableHead>
                    <TableHead className="w-20 text-center">Score</TableHead>
                    <TableHead>Feedback</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cellBreakdown.criteria.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-4 text-muted text-xs">
                        No criteria defined for this round.
                      </TableCell>
                    </TableRow>
                  ) : (
                    cellBreakdown.criteria.map((cr) => (
                      <TableRow key={cr.criterionId}>
                        <TableCell className="font-medium text-ink">
                          {cr.name}
                        </TableCell>
                        <TableCell className="text-center text-muted text-xs">
                          {cr.maxPoints}
                        </TableCell>
                        <TableCell className="text-center text-muted text-xs">
                          {cr.weight}x
                        </TableCell>
                        <TableCell className="text-center font-bold text-ink">
                          {cr.value !== null ? cr.value : '—'}
                        </TableCell>
                        <TableCell className="text-xs text-muted italic max-w-xs truncate">
                          {cr.comment || '—'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-between pt-2">
              {cellBreakdown.status === 'submitted' && selectedCell && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setUnlockTarget({
                      judgeId: selectedCell.judgeId,
                      judgeCode: selectedCell.judgeCode,
                      teamId: selectedCell.teamId,
                      teamName: selectedCell.teamName,
                      roundId: selectedCell.roundId,
                    });
                  }}
                >
                  <LockOpen className="w-4 h-4 mr-1.5 text-warning" />
                  Unlock for Judge
                </Button>
              )}
              <div className="ml-auto">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setBreakdownModalOpen(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Unlock Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!unlockTarget}
        title="Unlock Judge Submission?"
        message={`Are you sure you want to unlock the submission for ${unlockTarget?.judgeCode} on team "${unlockTarget?.teamName}"? This will allow the judge to edit and re-submit scores.`}
        confirmText="Unlock Submission"
        confirmVariant="primary"
        isLoading={isUnlocking}
        onConfirm={handleUnlockConfirm}
        onClose={() => setUnlockTarget(null)}
      />

      {/* Publish Leaderboard Dialog */}
      <ConfirmDialog
        isOpen={publishDialogOpen}
        title="Publish Leaderboard to App?"
        message={
          pendingCount > 0
            ? `There are still ${pendingCount} pending submission(s) in this round. Publishing now will calculate ranks and publish an updated snapshot immediately to all participant devices. Do you wish to proceed?`
            : `All scores have been submitted. Publishing now will update the leaderboard snapshot and broadcast live to all participant devices.`
        }
        confirmText="Publish Live"
        confirmVariant="primary"
        isLoading={isPublishing}
        onConfirm={handlePublishConfirm}
        onClose={() => setPublishDialogOpen(false)}
      />

      {/* Unpublish Leaderboard Dialog */}
      <ConfirmDialog
        isOpen={unpublishDialogOpen}
        title="Unpublish Leaderboard?"
        message="Unpublishing will mark this round as unpublished. Participants will see the round disabled until it is published again."
        confirmText="Unpublish"
        confirmVariant="danger"
        isLoading={isUnpublishing}
        onConfirm={handleUnpublishConfirm}
        onClose={() => setUnpublishDialogOpen(false)}
      />
    </div>
  );
}
