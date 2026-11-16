import React from 'react';
import Link from 'next/link';
import { supabaseAdmin, verifyAdminCaller } from '@/lib/supabaseAdmin';
import { AdminHeader } from '@/components/AdminHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Users,
  ShieldAlert,
  Users2,
  Award,
  ArrowRight,
  CheckCircle2,
  Clock,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  await verifyAdminCaller();

  // 1. Fetch participants stats
  const { data: profiles } = await supabaseAdmin
    .from('profiles')
    .select('must_change_password')
    .eq('role', 'participant');

  const totalParticipants = profiles?.length ?? 0;
  const passwordChangedCount = (profiles ?? []).filter(
    (p) => !p.must_change_password
  ).length;

  // 2. Fetch teams count
  const { count: teamsCount } = await supabaseAdmin
    .from('teams')
    .select('*', { count: 'exact', head: true });

  // 3. Fetch judges count
  const { count: judgesCount } = await supabaseAdmin
    .from('judges')
    .select('*', { count: 'exact', head: true });

  // 4. Fetch submissions progress
  const { count: totalAssigned } = await supabaseAdmin
    .from('judge_assignments')
    .select('*', { count: 'exact', head: true });

  const { count: totalSubmitted } = await supabaseAdmin
    .from('submissions')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'submitted');

  // 5. Fetch rounds & publish states
  const { data: rounds } = await supabaseAdmin
    .from('rounds')
    .select('*')
    .order('seq', { ascending: true });

  return (
    <div className="space-y-8">
      <AdminHeader
        title="Overview"
        subtitle="Real-time pulse of Prayatna 4.0 Hackathon operations"
      />

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Participants Metric */}
        <Card className="p-5">
          <div className="flex items-center justify-between text-muted mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Participants
            </span>
            <div className="w-8 h-8 rounded-full bg-accent-soft text-accent flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-ink">
            {passwordChangedCount}{' '}
            <span className="text-sm font-normal text-muted">
              / {totalParticipants} Active
            </span>
          </div>
          <p className="text-xs text-muted mt-1">
            {totalParticipants > 0
              ? `${Math.round((passwordChangedCount / totalParticipants) * 100)}% onboarded`
              : 'No participants'}
          </p>
        </Card>

        {/* Teams Metric */}
        <Card className="p-5">
          <div className="flex items-center justify-between text-muted mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Teams
            </span>
            <div className="w-8 h-8 rounded-full bg-accent-soft text-accent flex items-center justify-center">
              <Users2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-ink">{teamsCount ?? 0}</div>
          <p className="text-xs text-muted mt-1">Registered hackathon teams</p>
        </Card>

        {/* Judges Metric */}
        <Card className="p-5">
          <div className="flex items-center justify-between text-muted mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Judges
            </span>
            <div className="w-8 h-8 rounded-full bg-accent-soft text-accent flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-ink">{judgesCount ?? 0}</div>
          <p className="text-xs text-muted mt-1">Evaluation credentials active</p>
        </Card>

        {/* Submissions Metric */}
        <Card className="p-5">
          <div className="flex items-center justify-between text-muted mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Evaluations
            </span>
            <div className="w-8 h-8 rounded-full bg-accent-soft text-accent flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-ink">
            {totalSubmitted ?? 0}{' '}
            <span className="text-sm font-normal text-muted">
              / {totalAssigned ?? 0}
            </span>
          </div>
          <p className="text-xs text-muted mt-1">
            {totalAssigned && totalAssigned > 0
              ? `${Math.round(((totalSubmitted ?? 0) / totalAssigned) * 100)}% completed`
              : 'No assignments'}
          </p>
        </Card>
      </div>

      {/* Round Publish Status Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-ink">
            Rounds & Leaderboard Status
          </h3>
          <Link href="/admin/scores">
            <Button variant="ghost" size="sm" icon={<ArrowRight className="w-3.5 h-3.5" />}>
              Open Scoring Matrix
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(rounds ?? []).map((round) => (
            <Card key={round.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-muted uppercase tracking-wider">
                    Round {round.seq}
                  </span>
                  <Badge variant={round.is_published ? 'live' : 'neutral'}>
                    {round.is_published ? 'Live on app' : 'Not live'}
                  </Badge>
                </div>
                <h4 className="text-base font-bold text-ink">{round.name}</h4>
                <p className="text-xs text-muted mt-1 flex items-center gap-1.5">
                  {round.is_published ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                      Published {round.published_at ? new Date(round.published_at).toLocaleTimeString() : ''}
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5 text-muted" />
                      Scores hidden from mobile participants
                    </>
                  )}
                </p>
              </div>

              <div className="pt-4 mt-4 border-t border-line flex justify-end">
                <Link href={`/admin/scores?round=${round.id}`}>
                  <Button variant="secondary" size="sm">
                    Manage Scores
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
