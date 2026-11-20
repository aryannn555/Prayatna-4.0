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
  getTeams,
  createTeam,
  updateTeam,
  deleteTeam,
  importTeamsCSV,
} from '@/lib/actions/teams';
import { parseSeatingLocation, formatSeatingLocation } from '@/lib/seating';
import {
  Search,
  Plus,
  Upload,
  Edit,
  Trash2,
  Check,
  X,
  MapPin,
} from 'lucide-react';
import Papa from 'papaparse';

interface TeamItem {
  id: string;
  name: string;
  room: string | null;
  track: string | null;
  memberCount: number;
}

export default function TeamsPage() {
  const { success, error } = useToast();

  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modals state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [activeTeam, setActiveTeam] = useState<TeamItem | null>(null);

  // Add form state
  const [name, setName] = useState('');
  const [labNo, setLabNo] = useState('');
  const [floor, setFloor] = useState('1st Floor');
  const [block, setBlock] = useState('Block A');
  const [track, setTrack] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [inlineName, setInlineName] = useState('');
  const [inlineLabNo, setInlineLabNo] = useState('');
  const [inlineFloor, setInlineFloor] = useState('');
  const [inlineBlock, setInlineBlock] = useState('');
  const [inlineTrack, setInlineTrack] = useState('');

  const loadTeams = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getTeams();
      setTeams(data);
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to load teams');
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    void loadTeams();
  }, [loadTeams]);

  const filteredTeams = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return teams;
    return teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.room?.toLowerCase().includes(q) ||
        t.track?.toLowerCase().includes(q)
    );
  }, [teams, search]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const room = formatSeatingLocation(labNo, floor, block);
      await createTeam({ name, room, track });
      success('Team and lab seating assigned successfully');
      setAddModalOpen(false);
      setName('');
      setLabNo('');
      setFloor('1st Floor');
      setBlock('Block A');
      setTrack('');
      void loadTeams();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to create team');
    } finally {
      setSubmitting(false);
    }
  };

  const startInlineEdit = (team: TeamItem) => {
    const seating = parseSeatingLocation(team.room);
    setEditingId(team.id);
    setInlineName(team.name);
    setInlineLabNo(seating?.labNo || team.room || '');
    setInlineFloor(seating?.floor || '1st Floor');
    setInlineBlock(seating?.block || 'Block A');
    setInlineTrack(team.track || '');
  };

  const saveInlineEdit = async (id: string) => {
    try {
      const room = formatSeatingLocation(inlineLabNo, inlineFloor, inlineBlock);
      await updateTeam(id, {
        name: inlineName,
        room,
        track: inlineTrack,
      });
      success('Team updated successfully');
      setEditingId(null);
      void loadTeams();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to update team');
    }
  };

  const handleDelete = async () => {
    if (!activeTeam) return;
    setSubmitting(true);
    try {
      await deleteTeam(activeTeam.id);
      success('Team deleted');
      setConfirmDeleteOpen(false);
      void loadTeams();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to delete team');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse<{ name: string; room?: string; track?: string }>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          setSubmitting(true);
          const res = await importTeamsCSV(results.data);
          success(`CSV imported: ${res.created} created, ${res.updated} updated`);
          setCsvModalOpen(false);
          void loadTeams();
        } catch (err) {
          error(err instanceof Error ? err.message : 'Failed to import teams CSV');
        } finally {
          setSubmitting(false);
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Teams & Seating Allocation"
        subtitle="Manage competition teams, assigned lab numbers, floor levels, and blocks"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => setCsvModalOpen(true)}
              icon={<Upload className="w-4 h-4" />}
            >
              Import CSV
            </Button>
            <Button
              variant="primary"
              onClick={() => setAddModalOpen(true)}
              icon={<Plus className="w-4 h-4" />}
            >
              Add Team
            </Button>
          </div>
        }
      />

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted" />
          <input
            type="text"
            placeholder="Search teams by name, lab, block, track..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-9 pr-3 text-sm rounded-small border border-line bg-card focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <p className="text-xs text-muted">
          Showing {filteredTeams.length} of {teams.length} teams
        </p>
      </div>

      {loading ? (
        <Card className="p-0">
          <TableSkeleton rows={6} cols={6} />
        </Card>
      ) : filteredTeams.length === 0 ? (
        <EmptyState
          title="No teams found"
          description={
            search ? 'No teams match your search query.' : 'Create your first team or import from CSV.'
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Team Name</TableHead>
              <TableHead>Lab No.</TableHead>
              <TableHead>Floor</TableHead>
              <TableHead>Block</TableHead>
              <TableHead>Track</TableHead>
              <TableHead>Members</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTeams.map((t) => {
              const isEditing = editingId === t.id;
              const seating = parseSeatingLocation(t.room);

              return (
                <TableRow key={t.id}>
                  <TableCell>
                    {isEditing ? (
                      <input
                        type="text"
                        value={inlineName}
                        onChange={(e) => setInlineName(e.target.value)}
                        className="h-8 px-2 text-sm rounded border border-line bg-card focus:outline-none focus:ring-1 focus:ring-accent w-full"
                      />
                    ) : (
                      <span className="font-semibold text-ink">{t.name}</span>
                    )}
                  </TableCell>

                  <TableCell>
                    {isEditing ? (
                      <input
                        type="text"
                        placeholder="Lab 101"
                        value={inlineLabNo}
                        onChange={(e) => setInlineLabNo(e.target.value)}
                        className="h-8 px-2 text-sm rounded border border-line bg-card focus:outline-none focus:ring-1 focus:ring-accent w-24"
                      />
                    ) : (
                      <span className="text-xs font-semibold text-ink bg-black/5 px-2 py-1 rounded">
                        {seating?.labNo || t.room || 'TBD'}
                      </span>
                    )}
                  </TableCell>

                  <TableCell>
                    {isEditing ? (
                      <input
                        type="text"
                        placeholder="1st Floor"
                        value={inlineFloor}
                        onChange={(e) => setInlineFloor(e.target.value)}
                        className="h-8 px-2 text-sm rounded border border-line bg-card focus:outline-none focus:ring-1 focus:ring-accent w-24"
                      />
                    ) : (
                      <span className="text-xs text-ink font-medium">
                        {seating?.floor || 'Ground'}
                      </span>
                    )}
                  </TableCell>

                  <TableCell>
                    {isEditing ? (
                      <input
                        type="text"
                        placeholder="Block A"
                        value={inlineBlock}
                        onChange={(e) => setInlineBlock(e.target.value)}
                        className="h-8 px-2 text-sm rounded border border-line bg-card focus:outline-none focus:ring-1 focus:ring-accent w-24"
                      />
                    ) : (
                      <span className="text-xs text-muted font-medium inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-accent" />
                        {seating?.block || 'Main'}
                      </span>
                    )}
                  </TableCell>

                  <TableCell>
                    {isEditing ? (
                      <input
                        type="text"
                        placeholder="AI / ML"
                        value={inlineTrack}
                        onChange={(e) => setInlineTrack(e.target.value)}
                        className="h-8 px-2 text-sm rounded border border-line bg-card focus:outline-none focus:ring-1 focus:ring-accent w-32"
                      />
                    ) : t.track ? (
                      <Badge variant="accent">{t.track}</Badge>
                    ) : (
                      <span className="text-xs text-muted">Open Track</span>
                    )}
                  </TableCell>

                  <TableCell>
                    <Badge variant="neutral">
                      {t.memberCount} {t.memberCount === 1 ? 'member' : 'members'}
                    </Badge>
                  </TableCell>

                  <TableCell className="text-right">
                    {isEditing ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => saveInlineEdit(t.id)}
                          className="p-1 rounded bg-success-soft text-success hover:bg-[#BEE7D1]"
                          title="Save"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="p-1 rounded bg-danger-soft text-danger hover:bg-[#F9C3C5]"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => startInlineEdit(t)}
                          className="p-1.5 rounded-md hover:bg-black/5 text-muted hover:text-ink"
                          title="Edit Seating"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setActiveTeam(t);
                            setConfirmDeleteOpen(true);
                          }}
                          className="p-1.5 rounded-md hover:bg-danger-soft text-muted hover:text-danger"
                          title="Delete Team"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {/* Add Team Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add New Team & Seating"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4">
          <Input
            label="Team Name"
            placeholder="e.g. CyberKnight"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Lab No."
              placeholder="e.g. Lab 101"
              value={labNo}
              onChange={(e) => setLabNo(e.target.value)}
              required
            />
            <Input
              label="Floor"
              placeholder="e.g. 1st Floor"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
              required
            />
            <Input
              label="Block"
              placeholder="e.g. Block A"
              value={block}
              onChange={(e) => setBlock(e.target.value)}
              required
            />
          </div>

          <Input
            label="Challenge Track"
            placeholder="e.g. AI / Machine Learning"
            value={track}
            onChange={(e) => setTrack(e.target.value)}
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-line">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAddModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Team & Assign Seating
            </Button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        isOpen={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        title="Import Teams from CSV"
        description="CSV format: name, room, track"
      >
        <div className="space-y-4">
          <input
            type="file"
            accept=".csv"
            onChange={handleCsvFile}
            className="block w-full text-sm text-muted file:mr-4 file:py-2 file:px-4 file:rounded-small file:border-0 file:text-xs file:font-semibold file:bg-accent-soft file:text-accent hover:file:bg-[#D9DDFB] transition-colors"
          />
          <div className="flex justify-end pt-4 border-t border-line">
            <Button
              variant="secondary"
              onClick={() => setCsvModalOpen(false)}
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete Team?"
        description={`Are you sure you want to delete ${activeTeam?.name}? Any assigned participants will become unassigned.`}
        confirmText="Delete Team"
        variant="danger"
        loading={submitting}
      />
    </div>
  );
}
