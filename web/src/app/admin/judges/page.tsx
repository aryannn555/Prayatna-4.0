'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AdminHeader } from '@/components/AdminHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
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
  getJudges,
  createJudge,
  resetJudgePassword,
  deleteJudge,
  assignJudgeTeams,
} from '@/lib/actions/judges';
import { getTeams } from '@/lib/actions/teams';
import { getRounds } from '@/lib/actions/scores';
import {
  Plus,
  Printer,
  Copy,
  Check,
  KeyRound,
  Trash2,
  Users,
  AlertTriangle,
} from 'lucide-react';

interface JudgeRow {
  id: string;
  judge_code: string;
  display_name: string;
  created_at: string;
  judge_assignments: {
    round_id: string;
    team_id: string;
    teams: { id: string; name: string } | null;
  }[];
}

interface TeamItem {
  id: string;
  name: string;
}

interface RoundItem {
  id: string;
  name: string;
  seq: number;
}

export default function JudgesPage() {
  const { success, error } = useToast();

  const [judges, setJudges] = useState<JudgeRow[]>([]);
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [rounds, setRounds] = useState<RoundItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [credentialsModalOpen, setCredentialsModalOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [printSheetOpen, setPrintSheetOpen] = useState(false);

  // Active Judge
  const [activeJudge, setActiveJudge] = useState<JudgeRow | null>(null);

  // Form states
  const [judgeCode, setJudgeCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Credentials dialog display
  const [newCredentials, setNewCredentials] = useState<{
    judgeCode: string;
    displayName: string;
    tempPassword: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Assign teams modal state
  const [selectedRoundId, setSelectedRoundId] = useState<string>('');
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [jData, tData, rData] = await Promise.all([
        getJudges(),
        getTeams(),
        getRounds(),
      ]);
      setJudges(jData as unknown as JudgeRow[]);
      setTeams(tData.map((t) => ({ id: t.id, name: t.name })));
      setRounds(rData);
      if (rData.length > 0 && !selectedRoundId) {
        setSelectedRoundId(rData[0].id);
      }
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to load judges');
    } finally {
      setLoading(false);
    }
  }, [error, selectedRoundId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createJudge({ judgeCode, displayName });
      success(`Judge ${res.credentials.judgeCode} created`);
      setCreateModalOpen(false);
      setJudgeCode('');
      setDisplayName('');
      setNewCredentials(res.credentials);
      setCredentialsModalOpen(true);
      void loadData();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to create judge');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (judge: JudgeRow) => {
    setSubmitting(true);
    try {
      const res = await resetJudgePassword(judge.id);
      success(`Password reset for ${judge.judge_code}`);
      setNewCredentials({
        judgeCode: judge.judge_code,
        displayName: judge.display_name,
        tempPassword: res.tempPassword,
      });
      setCredentialsModalOpen(true);
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to reset password');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!activeJudge) return;
    setSubmitting(true);
    try {
      await deleteJudge(activeJudge.id);
      success('Judge deactivated and deleted');
      setConfirmDeleteOpen(false);
      void loadData();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to delete judge');
    } finally {
      setSubmitting(false);
    }
  };

  // Open team assignment modal
  const openAssignModal = (judge: JudgeRow) => {
    setActiveJudge(judge);
    const roundId = selectedRoundId || rounds[0]?.id || '';
    const currentAssigned = judge.judge_assignments
      .filter((a) => a.round_id === roundId)
      .map((a) => a.team_id);

    setSelectedTeamIds(currentAssigned);
    setAssignModalOpen(true);
  };

  const handleRoundChangeInModal = (roundId: string) => {
    setSelectedRoundId(roundId);
    if (!activeJudge) return;
    const currentAssigned = activeJudge.judge_assignments
      .filter((a) => a.round_id === roundId)
      .map((a) => a.team_id);
    setSelectedTeamIds(currentAssigned);
  };

  const toggleTeamSelection = (teamId: string) => {
    setSelectedTeamIds((prev) =>
      prev.includes(teamId)
        ? prev.filter((id) => id !== teamId)
        : [...prev, teamId]
    );
  };

  // Warning check: teams in this round with fewer than 2 judges
  const teamsWithUnderTwoJudges = useMemo(() => {
    if (!selectedRoundId) return [];

    // Map of teamId -> judgeCount in this round
    const countMap = new Map<string, number>();
    for (const j of judges) {
      for (const a of j.judge_assignments) {
        if (a.round_id === selectedRoundId) {
          countMap.set(a.team_id, (countMap.get(a.team_id) || 0) + 1);
        }
      }
    }

    // Include pending edits for activeJudge
    if (activeJudge) {
      for (const a of activeJudge.judge_assignments) {
        if (a.round_id === selectedRoundId) {
          countMap.set(
            a.team_id,
            Math.max(0, (countMap.get(a.team_id) || 0) - 1)
          );
        }
      }
      for (const id of selectedTeamIds) {
        countMap.set(id, (countMap.get(id) || 0) + 1);
      }
    }

    return teams.filter((t) => (countMap.get(t.id) || 0) < 2);
  }, [judges, teams, selectedRoundId, selectedTeamIds, activeJudge]);

  const handleSaveAssignments = async () => {
    if (!activeJudge || !selectedRoundId) return;
    setSubmitting(true);
    try {
      await assignJudgeTeams({
        judgeId: activeJudge.id,
        roundId: selectedRoundId,
        teamIds: selectedTeamIds,
      });
      success(`Assignments updated for ${activeJudge.judge_code}`);
      setAssignModalOpen(false);
      void loadData();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to save assignments');
    } finally {
      setSubmitting(false);
    }
  };

  const copyCredentials = () => {
    if (!newCredentials) return;
    const text = `Prayatna 4.0 Judge Credentials\nJudge Code: ${newCredentials.judgeCode}\nTemporary Password: ${newCredentials.tempPassword}\nPortal: ${window.location.origin}/login`;
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Judges"
        subtitle="Manage judge access credentials, evaluation assignments, and scoresheets"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => setPrintSheetOpen(true)}
              icon={<Printer className="w-4 h-4" />}
            >
              Print Credentials Sheet
            </Button>
            <Button
              variant="primary"
              onClick={() => setCreateModalOpen(true)}
              icon={<Plus className="w-4 h-4" />}
            >
              Create Judge
            </Button>
          </div>
        }
      />

      {loading ? (
        <Card className="p-0">
          <TableSkeleton rows={5} cols={4} />
        </Card>
      ) : judges.length === 0 ? (
        <EmptyState
          title="No judges configured"
          description="Create your first judge account to start assigning evaluation teams."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Judge Code</TableHead>
              <TableHead>Display Name</TableHead>
              <TableHead>Assigned Teams</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {judges.map((j) => {
              const currentRoundAssignments = j.judge_assignments.filter(
                (a) => !selectedRoundId || a.round_id === selectedRoundId
              );

              return (
                <TableRow key={j.id}>
                  <TableCell className="font-bold text-accent">
                    {j.judge_code}
                  </TableCell>
                  <TableCell className="font-medium text-ink">
                    {j.display_name}
                  </TableCell>
                  <TableCell>
                    {currentRoundAssignments.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 max-w-md">
                        {currentRoundAssignments.map((a, idx) => (
                          <Badge key={idx} variant="neutral">
                            {a.teams?.name || 'Team'}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-muted">No teams assigned</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openAssignModal(j)}
                        icon={<Users className="w-3.5 h-3.5" />}
                      >
                        Assign ({currentRoundAssignments.length})
                      </Button>
                      <button
                        onClick={() => handleResetPassword(j)}
                        className="p-1.5 rounded-md hover:bg-black/5 text-muted hover:text-accent"
                        title="Reset Credentials"
                      >
                        <KeyRound className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          setActiveJudge(j);
                          setConfirmDeleteOpen(true);
                        }}
                        className="p-1.5 rounded-md hover:bg-danger-soft text-muted hover:text-danger"
                        title="Deactivate Judge"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {/* Create Judge Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create Judge Account"
        description="Generates readable 8-character credentials and derived internal auth user"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <Input
            label="Judge Code / ID"
            placeholder="J-01, J-02..."
            value={judgeCode}
            onChange={(e) => setJudgeCode(e.target.value)}
            required
            autoFocus
          />
          <Input
            label="Display Name"
            placeholder="Dr. Rajesh Sharma"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-line">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Generate Credentials
            </Button>
          </div>
        </form>
      </Modal>

      {/* Single Judge Credentials Reveal Dialog */}
      <Modal
        isOpen={credentialsModalOpen}
        onClose={() => setCredentialsModalOpen(false)}
        title="Judge Credentials Generated"
        description="Shown once. Copy and share securely with the judge."
        maxWidth="sm"
        footer={
          <Button
            className="w-full"
            variant="primary"
            onClick={copyCredentials}
            icon={copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          >
            {copied ? 'Copied to Clipboard!' : 'Copy Credentials'}
          </Button>
        }
      >
        {newCredentials && (
          <div className="space-y-4">
            <div className="p-4 rounded-small bg-[#FAFBFD] border border-line space-y-3">
              <div>
                <span className="text-[11px] font-semibold text-muted uppercase">
                  Judge ID
                </span>
                <p className="text-base font-bold text-ink">
                  {newCredentials.judgeCode}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-muted uppercase">
                  Judge Name
                </span>
                <p className="text-sm font-medium text-ink">
                  {newCredentials.displayName}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-muted uppercase">
                  Temporary Password
                </span>
                <p className="text-lg font-mono font-bold tracking-widest text-accent bg-accent-soft p-2 rounded border border-accent-border text-center">
                  {newCredentials.tempPassword}
                </p>
              </div>
            </div>
            <p className="text-xs text-muted text-center">
              Judges sign in on the web login page typing this Judge ID and temporary password.
            </p>
          </div>
        )}
      </Modal>

      {/* Assign Teams Modal */}
      <Modal
        isOpen={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title={`Assign Teams to ${activeJudge?.judge_code}`}
        description="Select teams for evaluation in this round (typical 2 to 5 per judge)"
        maxWidth="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssignModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveAssignments} loading={submitting}>
              Save {selectedTeamIds.length} Assignments
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {/* Round Selector */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-muted uppercase">Round:</span>
            <div className="flex gap-2">
              {rounds.map((r) => (
                <button
                  key={r.id}
                  onClick={() => handleRoundChangeInModal(r.id)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                    selectedRoundId === r.id
                      ? 'bg-accent text-white'
                      : 'bg-[#F0F2F5] text-muted hover:text-ink'
                  }`}
                >
                  {r.name}
                </button>
              ))}
            </div>
          </div>

          {/* Warning Banner if any team in round has <2 judges */}
          {teamsWithUnderTwoJudges.length > 0 && (
            <div className="p-3 rounded-small bg-warning-soft border border-[#FDE29F] flex items-start gap-2.5 text-warning text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Review Coverage Warning:</span>{' '}
                {teamsWithUnderTwoJudges.length} teams have fewer than 2 judges assigned in this round (
                {teamsWithUnderTwoJudges.slice(0, 3).map((t) => t.name).join(', ')}
                {teamsWithUnderTwoJudges.length > 3 ? '...' : ''}).
              </div>
            </div>
          )}

          {/* Teams Multi-select Grid */}
          <div className="max-h-64 overflow-y-auto grid grid-cols-2 gap-2 p-1">
            {teams.map((t) => {
              const isSelected = selectedTeamIds.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTeamSelection(t.id)}
                  className={`p-3 rounded-small border text-left text-xs font-medium transition-colors flex items-center justify-between ${
                    isSelected
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-card hover:bg-[#F9FAFB] text-ink'
                  }`}
                >
                  <span>{t.name}</span>
                  {isSelected && <Check className="w-4 h-4 text-accent" />}
                </button>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* Printable Sheet Modal */}
      <Modal
        isOpen={printSheetOpen}
        onClose={() => setPrintSheetOpen(false)}
        title="Printable Judges Credentials Sheet"
        description="Print or export as PDF for distribution on event day"
        maxWidth="2xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPrintSheetOpen(false)}>
              Close
            </Button>
            <Button
              variant="primary"
              onClick={() => window.print()}
              icon={<Printer className="w-4 h-4" />}
            >
              Print Sheet
            </Button>
          </>
        }
      >
        <div className="space-y-4 print:p-0">
          <div className="border border-line rounded p-4 bg-white">
            <div className="text-center pb-4 border-b border-line mb-4">
              <h2 className="text-lg font-bold">PRAYATNA 4.0 — JUDGES CREDENTIALS</h2>
              <p className="text-xs text-muted">
                Portal: {typeof window !== 'undefined' ? window.location.origin : ''}/login
              </p>
            </div>
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2">Judge ID</th>
                  <th className="py-2">Display Name</th>
                  <th className="py-2">Assigned Teams</th>
                  <th className="py-2 text-right">Signature</th>
                </tr>
              </thead>
              <tbody>
                {judges.map((j) => (
                  <tr key={j.id} className="border-b border-line/60">
                    <td className="py-2.5 font-bold">{j.judge_code}</td>
                    <td className="py-2.5">{j.display_name}</td>
                    <td className="py-2.5">
                      {j.judge_assignments.length} assigned
                    </td>
                    <td className="py-2.5 text-right text-muted/40">_________________</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      {/* Confirm Deactivate Dialog */}
      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Deactivate Judge?"
        description={`Are you sure you want to delete judge ${activeJudge?.judge_code} (${activeJudge?.display_name})? Any assigned submissions will be cleared.`}
        confirmText="Deactivate"
        variant="danger"
        loading={submitting}
      />
    </div>
  );
}
