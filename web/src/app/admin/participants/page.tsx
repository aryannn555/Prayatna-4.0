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
  getParticipants,
  addParticipant,
  resetParticipantPassword,
  updateParticipant,
  deleteParticipant,
  importParticipantsCSV,
  type CSVImportRow,
} from '@/lib/actions/participants';
import { getTeams } from '@/lib/actions/teams';
import { getBusesWithStops } from '@/lib/actions/bus';
import {
  Search,
  Plus,
  Upload,
  KeyRound,
  Trash2,
  Edit,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import Papa from 'papaparse';

interface ParticipantRow {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  team_id: string | null;
  bus_id: string | null;
  must_change_password: boolean;
  role: string;
  created_at: string;
  teams: { id: string; name: string } | null;
  buses: { id: string; name: string } | null;
}

export default function ParticipantsPage() {
  const { success, error } = useToast();

  const [participants, setParticipants] = useState<ParticipantRow[]>([]);
  const [teams, setTeams] = useState<{ id: string; name: string }[]>([]);
  const [buses, setBuses] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modals state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [activeParticipant, setActiveParticipant] = useState<ParticipantRow | null>(null);

  // Form states
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formTeamId, setFormTeamId] = useState('');
  const [formBusId, setFormBusId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // CSV Import State
  const [csvData, setCsvData] = useState<CSVImportRow[]>([]);
  const [dryRunReport, setDryRunReport] = useState<{
    total: number;
    valid: number;
    skipped: number;
    errors: { row: number; email: string; reason: string }[];
  } | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [pData, tData, bData] = await Promise.all([
        getParticipants(),
        getTeams(),
        getBusesWithStops(),
      ]);
      setParticipants(pData as unknown as ParticipantRow[]);
      setTeams(tData.map((t) => ({ id: t.id, name: t.name })));
      setBuses(bData.map((b) => ({ id: b.id, name: b.name })));
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to load participants');
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredParticipants = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return participants;
    return participants.filter(
      (p) =>
        p.full_name?.toLowerCase().includes(q) ||
        p.email?.toLowerCase().includes(q) ||
        p.phone?.toLowerCase().includes(q) ||
        p.teams?.name.toLowerCase().includes(q) ||
        p.buses?.name.toLowerCase().includes(q)
    );
  }, [participants, search]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await addParticipant({
        fullName: formName,
        email: formEmail,
        phone: formPhone,
        teamId: formTeamId || null,
        busId: formBusId || null,
      });
      success('Participant added successfully');
      setAddModalOpen(false);
      setFormName('');
      setFormEmail('');
      setFormPhone('');
      setFormTeamId('');
      setFormBusId('');
      void loadData();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to add participant');
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (p: ParticipantRow) => {
    setActiveParticipant(p);
    setFormName(p.full_name || '');
    setFormPhone(p.phone || '');
    setFormTeamId(p.team_id || '');
    setFormBusId(p.bus_id || '');
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeParticipant) return;
    setSubmitting(true);
    try {
      await updateParticipant(activeParticipant.id, {
        fullName: formName,
        phone: formPhone,
        teamId: formTeamId || null,
        busId: formBusId || null,
      });
      success('Participant updated');
      setEditModalOpen(false);
      void loadData();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to update participant');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    if (!activeParticipant) return;
    setSubmitting(true);
    try {
      await resetParticipantPassword(activeParticipant.id);
      success(`Password reset for ${activeParticipant.full_name || 'participant'}`);
      setConfirmResetOpen(false);
      void loadData();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to reset password');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!activeParticipant) return;
    setSubmitting(true);
    try {
      await deleteParticipant(activeParticipant.id);
      success('Participant deleted');
      setConfirmDeleteOpen(false);
      void loadData();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to delete participant');
    } finally {
      setSubmitting(false);
    }
  };

  // CSV file selection and parsing
  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse<CSVImportRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        setCsvData(results.data);
        // Automatically run dry run preview
        try {
          const report = await importParticipantsCSV(results.data, true);
          setDryRunReport(report);
        } catch (err) {
          error(err instanceof Error ? err.message : 'Failed to validate CSV');
        }
      },
    });
  };

  const executeCsvImport = async () => {
    if (csvData.length === 0) return;
    setSubmitting(true);
    try {
      const res = await importParticipantsCSV(csvData, false);
      success(`Imported ${res.created} participants (${res.skipped} skipped)`);
      setCsvModalOpen(false);
      setCsvData([]);
      setDryRunReport(null);
      void loadData();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Participants"
        subtitle="Manage onboarding, team assignments, and credentials"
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
              Add Participant
            </Button>
          </div>
        }
      />

      {/* Search Input Filter */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted" />
          <input
            type="text"
            placeholder="Search by name, email, team, bus..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-9 pr-3 text-sm rounded-small border border-line bg-card focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <p className="text-xs text-muted">
          Showing {filteredParticipants.length} of {participants.length}
        </p>
      </div>

      {/* Participants Table */}
      {loading ? (
        <Card className="p-0">
          <TableSkeleton rows={8} cols={6} />
        </Card>
      ) : filteredParticipants.length === 0 ? (
        <EmptyState
          title="No participants found"
          description={
            search
              ? 'No participants match your search query.'
              : 'Add your first participant or import from CSV.'
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Full Name</TableHead>
              <TableHead>Email / Phone</TableHead>
              <TableHead>Team</TableHead>
              <TableHead>Bus</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredParticipants.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-semibold text-ink">
                  {p.full_name || 'Unnamed'}
                </TableCell>
                <TableCell>
                  <div className="text-xs">{p.email}</div>
                  {p.phone && (
                    <div className="text-[11px] text-muted">{p.phone}</div>
                  )}
                </TableCell>
                <TableCell>
                  {p.teams ? (
                    <Badge variant="accent">{p.teams.name}</Badge>
                  ) : (
                    <span className="text-xs text-muted">Unassigned</span>
                  )}
                </TableCell>
                <TableCell>
                  {p.buses ? (
                    <Badge variant="neutral">{p.buses.name}</Badge>
                  ) : (
                    <span className="text-xs text-muted">Self</span>
                  )}
                </TableCell>
                <TableCell>
                  {!p.must_change_password ? (
                    <Badge variant="success" className="gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Active
                    </Badge>
                  ) : (
                    <Badge variant="warning" className="gap-1">
                      <Clock className="w-3 h-3" />
                      Pending Setup
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      onClick={() => openEdit(p)}
                      title="Edit Details"
                      className="p-1.5 rounded-md hover:bg-black/5 text-muted hover:text-ink transition-colors"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        setActiveParticipant(p);
                        setConfirmResetOpen(true);
                      }}
                      title="Reset Password to Default"
                      className="p-1.5 rounded-md hover:bg-black/5 text-muted hover:text-accent transition-colors"
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        setActiveParticipant(p);
                        setConfirmDeleteOpen(true);
                      }}
                      title="Delete Participant"
                      className="p-1.5 rounded-md hover:bg-danger-soft text-muted hover:text-danger transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {/* Add Participant Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Single Participant"
        description="Creates user and profile with starting password"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4">
          <Input
            label="Full Name"
            placeholder="John Doe"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            required
          />
          <Input
            label="Email Address"
            type="email"
            placeholder="john@college.edu"
            value={formEmail}
            onChange={(e) => setFormEmail(e.target.value)}
            required
          />
          <Input
            label="Phone Number"
            placeholder="+91 9876543210"
            value={formPhone}
            onChange={(e) => setFormPhone(e.target.value)}
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-muted uppercase tracking-wider">
              Assigned Team
            </label>
            <select
              value={formTeamId}
              onChange={(e) => setFormTeamId(e.target.value)}
              className="w-full h-10 px-3 rounded-small border border-line bg-card text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <option value="">No Team (Assign Later)</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-muted uppercase tracking-wider">
              Assigned Bus
            </label>
            <select
              value={formBusId}
              onChange={(e) => setFormBusId(e.target.value)}
              className="w-full h-10 px-3 rounded-small border border-line bg-card text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <option value="">Self Commute</option>
              {buses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-line">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAddModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Participant
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Participant Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Participant"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <Input
            label="Full Name"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            required
          />
          <Input
            label="Phone Number"
            value={formPhone}
            onChange={(e) => setFormPhone(e.target.value)}
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-muted uppercase tracking-wider">
              Team
            </label>
            <select
              value={formTeamId}
              onChange={(e) => setFormTeamId(e.target.value)}
              className="w-full h-10 px-3 rounded-small border border-line bg-card text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <option value="">No Team</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-muted uppercase tracking-wider">
              Bus
            </label>
            <select
              value={formBusId}
              onChange={(e) => setFormBusId(e.target.value)}
              className="w-full h-10 px-3 rounded-small border border-line bg-card text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <option value="">Self Commute</option>
              {buses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-line">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        isOpen={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        title="Bulk Import Participants from CSV"
        description="CSV format: full_name, email, phone, team_name, bus_name"
        maxWidth="lg"
      >
        <div className="space-y-4">
          <input
            type="file"
            accept=".csv"
            onChange={handleCsvFile}
            className="block w-full text-sm text-muted file:mr-4 file:py-2 file:px-4 file:rounded-small file:border-0 file:text-xs file:font-semibold file:bg-accent-soft file:text-accent hover:file:bg-[#D9DDFB] transition-colors"
          />

          {dryRunReport && (
            <div className="p-4 rounded-small bg-[#FAFBFD] border border-line space-y-2 text-xs">
              <h4 className="font-semibold text-ink">Dry Run Validation Summary:</h4>
              <div className="grid grid-cols-3 gap-2 py-2">
                <div className="bg-white p-2 rounded border border-line">
                  <div className="text-muted">Total Rows</div>
                  <div className="text-base font-bold text-ink">{dryRunReport.total}</div>
                </div>
                <div className="bg-white p-2 rounded border border-line">
                  <div className="text-muted">Ready to Create</div>
                  <div className="text-base font-bold text-success">{dryRunReport.valid}</div>
                </div>
                <div className="bg-white p-2 rounded border border-line">
                  <div className="text-muted">Already Exist (Skip)</div>
                  <div className="text-base font-bold text-muted">{dryRunReport.skipped}</div>
                </div>
              </div>

              {dryRunReport.errors.length > 0 && (
                <div className="space-y-1 text-danger pt-2">
                  <p className="font-semibold">{dryRunReport.errors.length} Row Validation Errors:</p>
                  <ul className="list-disc pl-5 max-h-32 overflow-y-auto">
                    {dryRunReport.errors.map((err, i) => (
                      <li key={i}>
                        Row {err.row} ({err.email}): {err.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-line">
            <Button
              variant="secondary"
              onClick={() => {
                setCsvModalOpen(false);
                setCsvData([]);
                setDryRunReport(null);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={executeCsvImport}
              loading={submitting}
              disabled={!dryRunReport || dryRunReport.valid === 0}
            >
              Import {dryRunReport?.valid ?? 0} Participants
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm Password Reset Dialog */}
      <ConfirmDialog
        isOpen={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={handleResetPassword}
        title="Reset Participant Password?"
        description={`This will reset ${activeParticipant?.full_name || 'this participant'}'s password back to the starting password and require them to set a new password on their next mobile login.`}
        confirmText="Reset Password"
        variant="primary"
        loading={submitting}
      />

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete Participant?"
        description={`Are you sure you want to remove ${activeParticipant?.full_name || 'this participant'} (${activeParticipant?.email})? This action cascades and cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        loading={submitting}
      />
    </div>
  );
}
