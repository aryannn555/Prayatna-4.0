import { useState, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { computeRankDeltas } from '../utils/leaderboardCalculations';

export interface LeaderboardEntry {
  round_id: string;
  team_id: string;
  team_name: string;
  team_track: string | null;
  total: number;
  rank: number;
  published_at: string;
  delta: number;
}

export interface RoundInfo {
  id: string;
  name: string;
  seq: number;
  is_published: boolean;
  published_at: string | null;
}

export const ROUNDS_QUERY_KEY = ['rounds'] as const;
export const LEADERBOARD_QUERY_KEY = (roundId?: string) => ['leaderboard', roundId] as const;

/**
 * Fetch all rounds ordered by seq
 */
export async function fetchRounds(): Promise<RoundInfo[]> {
  const { data, error } = await supabase
    .from('rounds')
    .select('id, name, seq, is_published, published_at')
    .order('seq', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

/**
 * Fetch published leaderboard for a specific round
 */
export async function fetchLeaderboardByRound(roundId: string): Promise<Omit<LeaderboardEntry, 'delta'>[]> {
  const { data, error } = await supabase
    .from('leaderboard_published')
    .select(`
      round_id,
      team_id,
      total,
      rank,
      published_at,
      teams (name, track)
    `)
    .eq('round_id', roundId)
    .order('rank', { ascending: true })
    .order('total', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  if (!data) return [];

  return data.map((row) => {
    const teamInfo = row.teams as unknown as { name?: string; track?: string | null } | null;
    return {
      round_id: row.round_id,
      team_id: row.team_id,
      team_name: teamInfo?.name || 'Unknown Team',
      team_track: teamInfo?.track || null,
      total: Number(row.total),
      rank: row.rank,
      published_at: row.published_at,
    };
  });
}

export function useRounds() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channelName = `rounds_${Math.random().toString(36).slice(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rounds' },
        () => {
          void queryClient.invalidateQueries({ queryKey: ROUNDS_QUERY_KEY });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return useQuery({
    queryKey: ROUNDS_QUERY_KEY,
    queryFn: fetchRounds,
  });
}

export function useLeaderboard(selectedRoundId?: string) {
  const queryClient = useQueryClient();
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);

  // Cache previous ranks map per round to compute rank movement deltas
  const previousRanksRef = useRef<Record<string, Record<string, number>>>({});

  // Realtime subscription on leaderboard_published table
  useEffect(() => {
    if (!selectedRoundId) return;

    const channelName = `leaderboard_${selectedRoundId}_${Math.random().toString(36).slice(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'leaderboard_published',
          filter: `round_id=eq.${selectedRoundId}`,
        },
        () => {
          // Record existing ranks before refetching so deltas can be calculated
          const cached = queryClient.getQueryData<LeaderboardEntry[]>(
            LEADERBOARD_QUERY_KEY(selectedRoundId)
          );
          if (cached && cached.length > 0) {
            const map: Record<string, number> = {};
            cached.forEach((item) => {
              map[item.team_id] = item.rank;
            });
            previousRanksRef.current[selectedRoundId] = map;
          }

          void queryClient.invalidateQueries({
            queryKey: LEADERBOARD_QUERY_KEY(selectedRoundId),
          });
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [selectedRoundId, queryClient]);

  const query = useQuery({
    queryKey: LEADERBOARD_QUERY_KEY(selectedRoundId),
    queryFn: async () => {
      if (!selectedRoundId) return [];
      const rows = await fetchLeaderboardByRound(selectedRoundId);

      // Compute deltas against previous snapshot if available
      const prevMap = previousRanksRef.current[selectedRoundId];
      const deltas = computeRankDeltas(rows, prevMap);

      return rows.map((r) => ({
        ...r,
        delta: deltas[r.team_id] ?? 0,
      }));
    },
    enabled: Boolean(selectedRoundId),
  });

  return {
    ...query,
    isRealtimeConnected,
  };
}
