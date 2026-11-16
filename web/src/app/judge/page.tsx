'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { JudgeHeader } from '@/components/JudgeHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDraftLocally } from '@/lib/judgeOfflineSync';
import {
  Users,
  MapPin,
  Tag,
  ArrowRight,
  CheckCircle2,
  Clock,
  CircleDashed,
  RotateCw,
  WifiOff,
} from 'lucide-react';

interface AssignedTeam {
  teamId: string;
  name: string;
  room: string | null;
  track: string | null;
  status: 'not_started' | 'draft' | 'submitted';
  submittedAt: string | null;
  scoreTotal: number | null;
}

interface RoundInfo {
  id: string;
  name: string;
  seq: number;
}

export default function JudgeDashboardPage() {
  const [judgeCode, setJudgeCode] = useState<string>('...');
  const [displayName, setDisplayName] = useState<string>('');
  const [judgeId, setJudgeId] = useState<string>('');

  const [rounds, setRounds] = useState<RoundInfo[]>([]);
  const [selectedRoundId, setSelectedRoundId] = useState<string>('');
  const [assignedTeams, setAssignedTeams] = useState<AssignedTeam[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isOffline, setIsOffline] = useState<boolean>(false);

  // Online / offline listeners
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    if (typeof window !== 'undefined') {
      setIsOffline(!navigator.onLine);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }
  }, []);

  const loadJudgeData = useCallback(async () => {
    try {
      setIsLoading(true);
      const supabase = createClient();

      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();

      if (userErr || !user) {
        setIsLoading(false);
        return;
      }

      setJudgeId(user.id);

      // 1. Fetch Judge Profile
      const { data: rawProfile } = await supabase
        .from('judges')
        .select('id, judge_code, display_name')
        .eq('id', user.id)
        .maybeSingle();

      const jProfile = rawProfile as unknown as {
        id: string;
        judge_code: string;
        display_name: string;
      } | null;

      if (jProfile) {
        setJudgeCode(jProfile.judge_code);
        setDisplayName(jProfile.display_name);
      } else {
        const metaCode = user.user_metadata?.judge_code || 'J-00';
        setJudgeCode(metaCode);
        setDisplayName(user.user_metadata?.display_name || '');
      }

      // 2. Fetch Rounds
      const { data: roundsData } = await supabase
        .from('rounds')
        .select('id, name, seq')
        .order('seq', { ascending: true });

      const fetchedRounds = (roundsData as unknown as RoundInfo[]) || [];
      setRounds(fetchedRounds);

      const activeRoundId = selectedRoundId || fetchedRounds[0]?.id || '';
      if (!selectedRoundId && activeRoundId) {
        setSelectedRoundId(activeRoundId);
      }

      if (!activeRoundId) {
        setIsLoading(false);
        return;
      }

      // 3. Fetch Assignments for Active Round (RLS filtered to judge_id = auth.uid())
      const { data: assignments, error: assignErr } = await supabase
        .from('judge_assignments')
        .select(`
          round_id,
          team_id,
          teams (id, name, room, track)
        `)
        .eq('judge_id', user.id)
        .eq('round_id', activeRoundId);

      if (assignErr) throw assignErr;

      // 4. Fetch Submissions (RLS filtered to judge_id = auth.uid())
      const { data: rawSubmissions } = await supabase
        .from('submissions')
        .select('team_id, status, submitted_at')
        .eq('judge_id', user.id)
        .eq('round_id', activeRoundId);

      const submissions = (rawSubmissions as unknown as {
        team_id: string;
        status: 'not_started' | 'draft' | 'submitted';
        submitted_at: string | null;
      }[]) || [];

      // 5. Fetch Scores (RLS filtered to judge_id = auth.uid())
      const { data: rawScores } = await supabase
        .from('scores')
        .select('team_id, criterion_id, value')
        .eq('judge_id', user.id)
        .eq('round_id', activeRoundId);

      const scores = (rawScores as unknown as {
        team_id: string;
        criterion_id: string;
        value: number;
      }[]) || [];

      const subMap = new Map((submissions || []).map((s) => [s.team_id, s]));
      const scoresMap = new Map<string, number>();

      for (const sc of scores || []) {
        const curr = scoresMap.get(sc.team_id) || 0;
        scoresMap.set(sc.team_id, curr + Number(sc.value));
      }

      // Build team entries
      const list: AssignedTeam[] = [];

      const typedAssignments = (assignments as unknown as {
        round_id: string;
        team_id: string;
        teams: {
          id: string;
          name: string;
          room: string | null;
          track: string | null;
        } | null;
      }[]) || [];

      for (const a of typedAssignments) {
        const t = a.teams;
        if (!t) continue;

        const sub = subMap.get(t.id);
        const serverScore = scoresMap.get(t.id);

        let status: 'not_started' | 'draft' | 'submitted' = 'not_started';
        let scoreTotal: number | null = null;

        if (sub?.status === 'submitted') {
          status = 'submitted';
          scoreTotal = serverScore !== undefined ? serverScore : null;
        } else if (serverScore !== undefined && serverScore > 0) {
          status = 'draft';
          scoreTotal = serverScore;
        } else {
          // Check IndexedDB offline draft
          const localDraft = await getDraftLocally(user.id, activeRoundId, t.id);
          if (localDraft && Object.keys(localDraft.scores).length > 0) {
            status = 'draft';
            let sum = 0;
            for (const item of Object.values(localDraft.scores)) {
              sum += item.value;
            }
            scoreTotal = sum;
          }
        }

        list.push({
          teamId: t.id,
          name: t.name,
          room: t.room,
          track: t.track,
          status,
          submittedAt: sub?.submitted_at || null,
          scoreTotal,
        });
      }

      // Sort: not_started first, then draft, then submitted
      list.sort((a, b) => {
        const order = { not_started: 0, draft: 1, submitted: 2 };
        if (order[a.status] !== order[b.status]) {
          return order[a.status] - order[b.status];
        }
        return a.name.localeCompare(b.name);
      });

      setAssignedTeams(list);
    } catch {
      // Flaky connection: retain local state
    } finally {
      setIsLoading(false);
    }
  }, [selectedRoundId]);

  useEffect(() => {
    loadJudgeData();
  }, [loadJudgeData]);

  const submittedCount = useMemo(
    () => assignedTeams.filter((t) => t.status === 'submitted').length,
    [assignedTeams]
  );

  return (
    <div className="min-h-screen bg-bg pb-16">
      <JudgeHeader
        judgeCode={judgeCode}
        displayName={displayName}
        submittedCount={submittedCount}
        totalAssigned={assignedTeams.length}
      />

      <main className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Offline indicator bar */}
        {isOffline && (
          <div className="p-3 bg-[#FFF3D6] border border-[#8A5A00]/20 rounded-card flex items-center gap-2.5 text-xs text-[#8A5A00] font-medium">
            <WifiOff className="w-4 h-4 shrink-0 text-[#8A5A00]" />
            <span>
              You are currently offline. Any scores you enter will be saved securely on this device and synchronized automatically when your connection is restored.
            </span>
          </div>
        )}

        {/* Round Switcher */}
        {rounds.length > 1 && (
          <div className="bg-white p-2.5 rounded-card border border-line flex items-center justify-between">
            <span className="text-xs font-semibold text-muted uppercase tracking-wider pl-2">
              Evaluation Round:
            </span>
            <div className="flex gap-1.5">
              {rounds.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setSelectedRoundId(r.id)}
                  className={`px-3.5 py-1.5 rounded-pill text-xs font-semibold transition-colors ${
                    selectedRoundId === r.id
                      ? 'bg-accent text-white shadow-xs'
                      : 'bg-bg text-ink hover:bg-accentSoft hover:text-accent'
                  }`}
                >
                  {r.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Section Heading */}
        <div className="flex items-center justify-between pt-1">
          <div>
            <h2 className="text-lg font-bold text-ink">Assigned Teams</h2>
            <p className="text-xs text-muted">
              Select a team to open the criteria evaluation and score sheet.
            </p>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={loadJudgeData}
            disabled={isLoading}
            className="text-muted hover:text-ink text-xs h-9"
          >
            <RotateCw
              className={`w-3.5 h-3.5 mr-1.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>
        </div>

        {/* Teams List */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-28 bg-white border border-line rounded-card animate-pulse"
              />
            ))}
          </div>
        ) : assignedTeams.length === 0 ? (
          <Card className="p-8">
            <EmptyState
              icon={<Users className="w-12 h-12 text-muted" />}
              title="No teams assigned yet"
              description="You have not been assigned to evaluate any teams in this round. Please contact the hackathon organizing desk."
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3.5">
            {assignedTeams.map((team) => {
              const isSubmitted = team.status === 'submitted';
              const isDraft = team.status === 'draft';

              return (
                <Link
                  key={team.teamId}
                  href={`/judge/team/${team.teamId}${
                    selectedRoundId ? `?round=${selectedRoundId}` : ''
                  }`}
                  className="block focus:outline-none group"
                >
                  <Card
                    className={`p-5 bg-white transition-all duration-150 border hover:border-accent hover:shadow-sm ${
                      isSubmitted
                        ? 'border-line/70 bg-[#FBFDFB]'
                        : isDraft
                        ? 'border-line'
                        : 'border-line'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-base text-ink group-hover:text-accent transition-colors">
                            {team.name}
                          </h3>

                          {isSubmitted ? (
                            <Badge variant="success">Submitted</Badge>
                          ) : isDraft ? (
                            <Badge variant="warning">Draft Saved</Badge>
                          ) : (
                            <Badge variant="neutral">Not Started</Badge>
                          )}
                        </div>

                        {/* Room and track badges */}
                        <div className="flex items-center gap-2 flex-wrap text-xs text-muted">
                          {team.room && (
                            <span className="inline-flex items-center gap-1 bg-bg px-2.5 py-1 rounded-small border border-line">
                              <MapPin className="w-3 h-3 text-muted" />
                              <span>{team.room}</span>
                            </span>
                          )}

                          {team.track && (
                            <span className="inline-flex items-center gap-1 bg-bg px-2.5 py-1 rounded-small border border-line">
                              <Tag className="w-3 h-3 text-muted" />
                              <span>{team.track}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right score / action */}
                      <div className="flex flex-col items-end shrink-0 pt-0.5">
                        {team.scoreTotal !== null ? (
                          <div className="text-right">
                            <span className="text-lg font-bold text-ink">
                              {team.scoreTotal.toFixed(1)}
                            </span>
                            <span className="text-xs text-muted ml-1">pts</span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted">—</span>
                        )}

                        <div className="flex items-center gap-1 text-xs font-semibold text-accent mt-2 group-hover:translate-x-0.5 transition-transform">
                          <span>{isSubmitted ? 'View Scores' : 'Evaluate'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
