'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { AdminHeader } from '@/components/AdminHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/Table';
import { useToast } from '@/components/ui/ToastProvider';
import {
  getActiveRestingOverview,
  scanRestingQr,
  type ActiveRestingPassItem,
  type TeamRestingSummary,
} from '@/lib/actions/passes';
import { BedDouble, QrCode, LogOut, RotateCw, Users } from 'lucide-react';

export default function RestingAdminPage() {
  const { showToast } = useToast();
  const [activePasses, setActivePasses] = useState<ActiveRestingPassItem[]>([]);
  const [teams, setTeams] = useState<TeamRestingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getActiveRestingOverview();
      setActivePasses(res.activePasses);
      setTeams(res.teams);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load resting room data',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCheckout(pass: ActiveRestingPassItem) {
    try {
      setBusyUserId(pass.userId);
      const result = await scanRestingQr({
        qrPayload: pass.userId,
        action: 'checkout',
      });
      if (result.status === 'checked_out') {
        showToast(
          `${pass.fullName} checked out — ${pass.teamName} slot freed`,
          'success'
        );
        await loadData();
      } else {
        showToast(result.message, 'error');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to free resting slot',
        'error'
      );
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div>
      <AdminHeader
        title="Resting Room"
        subtitle="Enforces the 2-at-table rule (max teamSize - 2 resting at once). Volunteers scan QR on entry and exit."
        actions={
          <div className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              onClick={loadData}
              disabled={loading}
              className="gap-2"
            >
              <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Link href="/admin/scanner?mode=resting">
              <Button className="gap-2">
                <QrCode className="w-4 h-4" />
                Open Resting QR Scanner
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Currently Inside
          </p>
          <p className="text-2xl font-bold text-ink mt-1">
            {activePasses.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Teams With Resting Members
          </p>
          <p className="text-2xl font-bold text-ink mt-1">
            {teams.filter((t) => t.activeRestingCount > 0).length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Table Rule
          </p>
          <p className="text-sm font-medium text-ink mt-1.5">
            Minimum 2 teammates must remain at lab/table
          </p>
        </Card>
      </div>

      {/* Currently Inside Table */}
      <Card className="mb-6 overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BedDouble className="w-4 h-4 text-accent" />
            <h3 className="font-semibold text-ink">
              Active Resting Room Occupants
            </h3>
          </div>
          <Badge variant={activePasses.length > 0 ? 'live' : 'neutral'}>
            {activePasses.length} inside
          </Badge>
        </div>

        {activePasses.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted">
            No participants are currently checked into the Resting Room.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Participant</TableHead>
                <TableHead>Team</TableHead>
                <TableHead>Lab / Table</TableHead>
                <TableHead>Admitted At</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activePasses.map((pass) => (
                <TableRow key={pass.id}>
                  <TableCell className="font-medium text-ink">
                    {pass.fullName}
                  </TableCell>
                  <TableCell>{pass.teamName}</TableCell>
                  <TableCell className="text-muted">
                    {pass.teamRoom || '—'}
                  </TableCell>
                  <TableCell className="text-muted text-xs">
                    {new Date(pass.admittedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyUserId === pass.userId}
                      onClick={() => handleCheckout(pass)}
                      className="gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Free Slot
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Team Occupancy Overview */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex items-center gap-2">
          <Users className="w-4 h-4 text-accent" />
          <h3 className="font-semibold text-ink">
            Team Resting Quota ({teams.length} teams)
          </h3>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Team</TableHead>
              <TableHead>Lab / Room</TableHead>
              <TableHead>Team Size</TableHead>
              <TableHead>Resting Slots</TableHead>
              <TableHead>Currently Resting</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {teams.map((team) => {
              const atLimit =
                team.maxResting === 0 ||
                team.activeRestingCount >= team.maxResting;
              return (
                <TableRow key={team.teamId}>
                  <TableCell className="font-medium text-ink">
                    {team.teamName}
                  </TableCell>
                  <TableCell className="text-muted">
                    {team.teamRoom || '—'}
                  </TableCell>
                  <TableCell>{team.teamSize}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        team.activeRestingCount > 0
                          ? atLimit
                            ? 'warning'
                            : 'success'
                          : 'neutral'
                      }
                    >
                      {team.activeRestingCount} / {team.maxResting} used
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted">
                    {team.restingMembers.length > 0
                      ? team.restingMembers.map((m) => m.fullName).join(', ')
                      : 'All at table'}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
