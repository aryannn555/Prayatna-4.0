'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  getProblemStatements,
  createProblemStatement,
  updateProblemStatement,
  deleteProblemStatement,
} from '@/lib/actions/problems';
import { formatDateTime, formatDateForInput } from '@/lib/utils';
import {
  Plus,
  FileCode,
  Edit2,
  Trash2,
  Eye,
  Lock,
  Unlock,
  Clock,
  Sparkles,
  RotateCw,
} from 'lucide-react';

interface ProblemItem {
  id: string;
  code: string;
  title: string;
  description: string;
  track: string | null;
  reveal_at: string;
  is_published: boolean;
  reveal_notified: boolean;
  created_at: string;
}

export default function AdminProblemsPage() {
  const { showToast } = useToast();

  const [problems, setProblems] = useState<ProblemItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Preview Modal
  const [previewOpen, setPreviewOpen] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    code: '',
    title: '',
    description: '',
    track: '',
    revealAt: '',
    isPublished: false,
  });

  // Delete State
  const [deleteTarget, setDeleteTarget] = useState<ProblemItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await getProblemStatements();
      setProblems(data as ProblemItem[]);
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to load problem statements', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAddModal = () => {
    setIsEditing(false);
    setEditingId(null);
    setFormData({
      code: '',
      title: '',
      description: '',
      track: '',
      revealAt: '',
      isPublished: false,
    });
    setModalOpen(true);
  };

  const openEditModal = (problem: ProblemItem) => {
    setIsEditing(true);
    setEditingId(problem.id);
    setFormData({
      code: problem.code,
      title: problem.title,
      description: problem.description,
      track: problem.track || '',
      revealAt: formatDateForInput(problem.reveal_at),
      isPublished: problem.is_published,
    });
    setModalOpen(true);
  };

  const handleTogglePublish = async (problem: ProblemItem) => {
    try {
      const newStatus = !problem.is_published;
      await updateProblemStatement(problem.id, {
        isPublished: newStatus,
      });
      showToast(
        `Problem ${problem.code} ${newStatus ? 'published' : 'unpublished'}`,
        'success'
      );
      await loadData();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to update publish status', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code.trim() || !formData.title.trim()) {
      showToast('Problem code and title are required', 'error');
      return;
    }
    if (!formData.description.trim()) {
      showToast('Description is required', 'error');
      return;
    }
    if (!formData.revealAt) {
      showToast('Reveal date-time is required', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      if (isEditing && editingId) {
        await updateProblemStatement(editingId, {
          code: formData.code,
          title: formData.title,
          description: formData.description,
          track: formData.track || null,
          revealAt: formData.revealAt,
          isPublished: formData.isPublished,
        });
        showToast('Problem statement updated', 'success');
      } else {
        await createProblemStatement({
          code: formData.code,
          title: formData.title,
          description: formData.description,
          track: formData.track || null,
          revealAt: formData.revealAt,
          isPublished: formData.isPublished,
        });
        showToast('Problem statement created successfully', 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to save problem statement', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      await deleteProblemStatement(deleteTarget.id);
      showToast(`Deleted problem statement "${deleteTarget.code}"`, 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to delete problem statement', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // Check preview lock state: are statements unlocked now?
  const now = useMemo(() => new Date(), []);
  const nextReveal = useMemo(() => {
    const future = problems
      .map((p) => new Date(p.reveal_at))
      .filter((d) => d > now)
      .sort((a, b) => a.getTime() - b.getTime());
    return future[0] || null;
  }, [problems, now]);

  const areStatementsUnlocked = useMemo(() => {
    return problems.some(
      (p) => p.is_published && new Date(p.reveal_at) <= now
    );
  }, [problems, now]);

  return (
    <div>
      <AdminHeader
        title="Problem Statements"
        subtitle="Manage problem statement tracks, descriptions, and synchronized release timing."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={loadData}
              disabled={isLoading}
            >
              <RotateCw className={`w-4 h-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPreviewOpen(true)}
              disabled={problems.length === 0}
            >
              <Eye className="w-4 h-4 mr-1.5" />
              Preview Mobile View
            </Button>
            <Button variant="primary" size="sm" onClick={openAddModal}>
              <Plus className="w-4 h-4 mr-1.5" />
              Add Statement
            </Button>
          </div>
        }
      />

      <div className="p-8 space-y-6">
        {/* Status Banner */}
        <div className="bg-white p-4 rounded-card border border-line flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-pill flex items-center justify-center ${
                areStatementsUnlocked
                  ? 'bg-successSoft text-success'
                  : 'bg-accentSoft text-accent'
              }`}
            >
              {areStatementsUnlocked ? (
                <Unlock className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="text-sm font-semibold text-ink">
                {areStatementsUnlocked
                  ? 'Statements are currently unlocked for participants'
                  : 'Statements are currently locked'}
              </div>
              <div className="text-xs text-muted">
                {nextReveal
                  ? `Next reveal scheduled at ${formatDateTime(nextReveal.toISOString())}`
                  : problems.length > 0
                  ? 'No future reveals scheduled.'
                  : 'No problem statements created yet.'}
              </div>
            </div>
          </div>

          <div className="text-xs text-muted flex items-center gap-2">
            <span className="font-semibold text-ink">{problems.length}</span> total statements •{' '}
            <span className="font-semibold text-success">
              {problems.filter((p) => p.is_published).length}
            </span>{' '}
            published
          </div>
        </div>

        {/* Statements Table */}
        <Card className="overflow-hidden">
          {isLoading ? (
            <div className="p-6">
              <TableSkeleton columns={6} rows={5} />
            </div>
          ) : problems.length === 0 ? (
            <EmptyState
              icon={<FileCode className="w-12 h-12 text-muted" />}
              title="No problem statements yet"
              description="Add hackathon challenges with problem codes, descriptions, and synchronized reveal countdowns."
              action={
                <Button variant="primary" size="sm" onClick={openAddModal}>
                  <Plus className="w-4 h-4 mr-1.5" />
                  Add First Statement
                </Button>
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">Code</TableHead>
                  <TableHead className="min-w-[180px]">Title</TableHead>
                  <TableHead className="w-36">Track</TableHead>
                  <TableHead className="min-w-[160px]">Reveal At (IST)</TableHead>
                  <TableHead className="w-32">Status</TableHead>
                  <TableHead className="w-28 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {problems.map((problem) => {
                  const isFuture = new Date(problem.reveal_at) > now;

                  return (
                    <TableRow key={problem.id}>
                      <TableCell className="font-bold text-accent">
                        {problem.code}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-ink">{problem.title}</div>
                        <div className="text-xs text-muted line-clamp-1 max-w-md">
                          {problem.description}
                        </div>
                      </TableCell>
                      <TableCell>
                        {problem.track ? (
                          <Badge variant="neutral">{problem.track}</Badge>
                        ) : (
                          <span className="text-xs text-muted italic">General</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-ink">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-muted shrink-0" />
                          <span>{formatDateTime(problem.reveal_at)}</span>
                        </div>
                        {isFuture && (
                          <span className="text-[11px] text-warning font-medium">
                            (Countdown active)
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(problem)}
                          className="focus:outline-none"
                          title="Click to toggle publish status"
                        >
                          {problem.is_published ? (
                            <Badge variant="success">Published</Badge>
                          ) : (
                            <Badge variant="neutral">Draft</Badge>
                          )}
                        </button>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="p-1.5 h-auto text-muted hover:text-ink"
                            onClick={() => openEditModal(problem)}
                            title="Edit Statement"
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="p-1.5 h-auto text-muted hover:text-danger"
                            onClick={() => setDeleteTarget(problem)}
                            title="Delete Statement"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>

      {/* Add / Edit Problem Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isEditing ? 'Edit Problem Statement' : 'Add Problem Statement'}
        subtitle="Manage problem definition, track classification, and unlock schedule."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <Input
              label="Code (e.g. PS-01)"
              required
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              placeholder="PS-01"
            />
            <div className="col-span-2">
              <Input
                label="Track (optional)"
                value={formData.track}
                onChange={(e) => setFormData({ ...formData, track: e.target.value })}
                placeholder="e.g. AI / Healthcare / FinTech"
              />
            </div>
          </div>

          <Input
            label="Problem Title"
            required
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="e.g. Autonomous Traffic Optimization for Emergency Vehicles"
          />

          <div>
            <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wider">
              Problem Description
            </label>
            <textarea
              required
              rows={5}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Provide complete problem background, constraints, deliverable expectations, and datasets..."
              className="w-full px-3 py-2 bg-white border border-line rounded-small text-ink text-sm focus:outline-none focus:border-accent"
            />
          </div>

          <Input
            label="Reveal At (IST)"
            type="datetime-local"
            required
            value={formData.revealAt}
            onChange={(e) => setFormData({ ...formData, revealAt: e.target.value })}
          />

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isPublished"
              checked={formData.isPublished}
              onChange={(e) =>
                setFormData({ ...formData, isPublished: e.target.checked })
              }
              className="w-4 h-4 text-accent border-line rounded focus:ring-accent"
            />
            <label htmlFor="isPublished" className="text-sm text-ink select-none cursor-pointer">
              Mark as Published (Statement unlocks once Reveal At time is reached)
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {isEditing ? 'Save Changes' : 'Create Statement'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Mobile App Preview Modal */}
      <Modal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Mobile App Simulation"
        subtitle="This preview simulates what participants currently see in the Problems tab on their phones."
      >
        <div className="max-w-md mx-auto space-y-4">
          {!areStatementsUnlocked ? (
            /* Locked Preview */
            <div className="space-y-4">
              <div className="bg-dark text-white p-5 rounded-hero text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-darkChip flex items-center justify-center mx-auto text-darkFill">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-base">
                    Statements unlock at{' '}
                    {nextReveal
                      ? new Date(nextReveal).toLocaleTimeString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false,
                        })
                      : '11:00'}
                  </h4>
                  <p className="text-darkText text-xs mt-1">
                    Problem statements will unlock automatically using server time.
                  </p>
                </div>

                {/* Countdown tiles */}
                <div className="grid grid-cols-3 gap-2 pt-2">
                  <div className="bg-darkChip rounded-small py-2 px-1">
                    <div className="text-lg font-bold text-white">01</div>
                    <div className="text-[10px] text-darkText uppercase">Hours</div>
                  </div>
                  <div className="bg-darkChip rounded-small py-2 px-1">
                    <div className="text-lg font-bold text-white">45</div>
                    <div className="text-[10px] text-darkText uppercase">Minutes</div>
                  </div>
                  <div className="bg-darkChip rounded-small py-2 px-1">
                    <div className="text-lg font-bold text-white">20</div>
                    <div className="text-[10px] text-darkText uppercase">Seconds</div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-muted uppercase tracking-wider">
                  What you will see
                </div>
                <div className="p-4 bg-white rounded-card border border-line space-y-2 opacity-60">
                  <div className="h-4 bg-line rounded w-1/3 animate-pulse" />
                  <div className="h-3 bg-line rounded w-full animate-pulse" />
                  <div className="h-3 bg-line rounded w-2/3 animate-pulse" />
                </div>
                <div className="p-4 bg-white rounded-card border border-line space-y-2 opacity-60">
                  <div className="h-4 bg-line rounded w-1/4 animate-pulse" />
                  <div className="h-3 bg-line rounded w-full animate-pulse" />
                  <div className="h-3 bg-line rounded w-1/2 animate-pulse" />
                </div>
                <p className="text-[11px] text-muted text-center pt-1">
                  Saved on participant phones after unlock for offline reference.
                </p>
              </div>
            </div>
          ) : (
            /* Unlocked Preview */
            <div className="space-y-3">
              <div className="p-3 bg-successSoft border border-line rounded-card flex items-center gap-2 text-xs text-success font-semibold">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Statements unlocked and synced to participant devices</span>
              </div>

              {problems
                .filter((p) => p.is_published && new Date(p.reveal_at) <= now)
                .map((p) => (
                  <Card key={p.id} className="p-4 bg-white space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-accent">{p.code}</span>
                      {p.track && <Badge variant="neutral">{p.track}</Badge>}
                    </div>
                    <h5 className="font-bold text-sm text-ink">{p.title}</h5>
                    <p className="text-xs text-muted line-clamp-3">{p.description}</p>
                  </Card>
                ))}
            </div>
          )}

          <div className="pt-2 text-center">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPreviewOpen(false)}
            >
              Close Preview
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete Problem Statement?"
        message={`Are you sure you want to delete problem statement "${deleteTarget?.code} - ${deleteTarget?.title}"?`}
        confirmText="Delete Statement"
        confirmVariant="danger"
        isLoading={isDeleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
