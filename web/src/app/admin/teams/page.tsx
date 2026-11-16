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
import {
  Search,
  Plus,
  Upload,
  Edit,
  Trash2,
  Check,
  X,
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
  const [room, setRoom] = useState('');
  const [track, setTrack] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [inlineName, setInlineName] = useState('');
  const [inlineRoom, setInlineRoom] = useState('');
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
      await createTeam({ name, room, track });
      success('Team created successfully');
      setAddModalOpen(false);
      setName('');
      setRoom('');
      setTrack('');
      void loadTeams();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to create team');
    } finally {
      setSubmitting(false);
    }
  };

  const startInlineEdit = (team: TeamItem) => {
    setEditingId(team.id);
    setInlineName(team.name);
    setInlineRoom(team.room || '');
    setInlineTrack(team.track || '');
  };

  const saveInlineEdit = async (id: string) => {
    try {
      await updateTeam(id, {
        name: inlineName,
        room: inlineRoom,
        track: inlineTrack,
      });
      success('Team updated');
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
        title="Teams"
        subtitle="Manage hackathon teams, assigned hacking rooms, and tracks"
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
            placeholder="Search teams by name, room, track..."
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
          <TableSkeleton rows={6} cols={5} />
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
              <TableHead>Room / Table</TableHead>
              <TableHead>Challenge Track</TableHead>
              <TableHead>Members</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTeams.map((t) => {
              const isEditing = editingId === t.id;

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
                        placeholder="Lab 201"
                        value={inlineRoom}
                        onChange={(e) => setInlineRoom(e.target.value)}
                        className="h-8 px-2 text-sm rounded border border-line bg-card focus:outline-none focus:ring-1 focus:ring-accent w-32"
                      />
                    ) : t.room ? (
                      <span className="text-xs text-ink font-medium">{t.room}</span>
                    ) : (
                      <span className="text-xs text-muted">TBD</span>
                    )}
                  </TableCell>

                  <TableCell>
                    {isEditing ? (
                      <input
                        type="text"
                        placeholder="AI / ML"
                        value={inlineTrack}
                        onChange={(e) => setInlineTrack(e.target.value)}
                        className="h-8 px-2 text-sm rounded border border-line bg-card focus:outline-none focus:ring-1 focus:ring-accent w-36"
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
                          title="Edit Inline"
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
        title="Add New Team"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4">
          <Input
            label="Team Name"
            placeholder="ByteForce"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Room / Table Location"
            placeholder="Auditorium - Table 14"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
          />
          <Input
            label="Challenge Track"
            placeholder="AI / ML, Web3, IoT..."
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
              Create Team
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
