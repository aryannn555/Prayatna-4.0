import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';
import { calculateClockOffset } from '../utils/countdownCalculations';

export type ProblemStatement = Database['public']['Tables']['problem_statements']['Row'];

export const PROBLEM_STATEMENTS_QUERY_KEY = ['problem_statements'] as const;
export const NEXT_REVEAL_QUERY_KEY = ['next_reveal'] as const;
export const SERVER_CLOCK_OFFSET_QUERY_KEY = ['server_clock_offset'] as const;
const SCHEDULED_REVEAL_NOTIF_KEY = 'PRAYATNA_SCHEDULED_REVEAL_TARGET';

/**
 * Periodically calculates offset between server time and device clock.
 * Recomputed every 3 minutes.
 */
export function useServerClockOffset() {
  return useQuery<number>({
    queryKey: SERVER_CLOCK_OFFSET_QUERY_KEY,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_server_time');
      if (error || !data) {
        return 0;
      }
      return calculateClockOffset(data, new Date());
    },
    staleTime: 60_000,
    refetchInterval: 180_000,
    retry: 2,
  });
}

export interface NextRevealData {
  nextRevealAt: string | null;
  upcomingCount: number;
}

/**
 * Fetches next reveal timestamp from public-safe next_reveal view.
 */
export function useNextReveal() {
  return useQuery<NextRevealData>({
    queryKey: NEXT_REVEAL_QUERY_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('next_reveal')
        .select('*')
        .maybeSingle();

      if (error || !data) {
        return {
          nextRevealAt: null,
          upcomingCount: 0,
        };
      }

      return {
        nextRevealAt: data.next_reveal_at,
        upcomingCount: data.upcoming_count ?? 0,
      };
    },
    staleTime: 30_000,
  });
}

/**
 * Fetches unlocked problem statements ordered by code.
 * Cached and persisted for offline resilience.
 */
export function useProblemStatements() {
  const queryClient = useQueryClient();

  // Realtime subscription on problem_statements table
  useEffect(() => {
    const channelName = `problem_statements_${Math.random().toString(36).slice(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'problem_statements',
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: PROBLEM_STATEMENTS_QUERY_KEY });
          void queryClient.invalidateQueries({ queryKey: NEXT_REVEAL_QUERY_KEY });
          void queryClient.invalidateQueries({ queryKey: ['problem_statements_teaser'] });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return useQuery<ProblemStatement[]>({
    queryKey: PROBLEM_STATEMENTS_QUERY_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('problem_statements')
        .select('*')
        .order('code', { ascending: true });

      if (error) {
        throw error;
      }

      return data ?? [];
    },
    staleTime: 30_000,
  });
}

/**
 * Schedules a local device notification for the target reveal time.
 */
export async function scheduleRevealNotification(targetIsoString: string): Promise<void> {
  try {
    const targetMs = new Date(targetIsoString).getTime();
    if (isNaN(targetMs) || targetMs <= Date.now()) {
      return;
    }

    // Check if notification already scheduled for this exact target
    const existing = await AsyncStorage.getItem(SCHEDULED_REVEAL_NOTIF_KEY);
    if (existing === targetIsoString) {
      return;
    }

    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      return;
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Problem Statements Unlocked!',
        body: 'Problem statements are now live. Tap to choose your challenge.',
        sound: true,
      },
      trigger: {
        date: new Date(targetMs),
      } as Notifications.NotificationTriggerInput,
    });

    await AsyncStorage.setItem(SCHEDULED_REVEAL_NOTIF_KEY, targetIsoString);
  } catch (err) {
    console.warn('Could not schedule reveal notification:', err);
  }
}

/**
 * Polling helper to aggressively refetch when countdown reaches 0
 * to account for any small admin publish or edge function propagation lag.
 */
export function useZeroRevealPoller(isAtZero: boolean, hasStatements: boolean) {
  const queryClient = useQueryClient();
  const pollCountRef = useRef(0);

  useEffect(() => {
    if (!isAtZero || hasStatements) {
      pollCountRef.current = 0;
      return;
    }

    // Poll every 2 seconds for up to 30 seconds (15 tries)
    const interval = setInterval(() => {
      if (pollCountRef.current >= 15) {
        clearInterval(interval);
        return;
      }
      pollCountRef.current += 1;
      void queryClient.invalidateQueries({ queryKey: PROBLEM_STATEMENTS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: NEXT_REVEAL_QUERY_KEY });
    }, 2000);

    return () => {
      clearInterval(interval);
    };
  }, [isAtZero, hasStatements, queryClient]);
}
