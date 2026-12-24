import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../../lib/supabase';
import { useSession } from '../../auth';
import type { MealType } from '../../../types/database';

export interface MealSlotItem {
  id: string;
  day: number;
  meal_type: MealType;
  label: string;
  is_enabled: boolean;
  sort_order: number;
}

export interface MealClaimItem {
  id: string;
  meal_slot_id: string;
  claimed_at: string;
}

export interface RestingMemberStatus {
  id: string;
  fullName: string;
  isResting: boolean;
  admittedAt: string | null;
}

export interface TeamRestingStatus {
  hasTeam: boolean;
  teamId: string | null;
  teamName: string | null;
  teamRoom: string | null;
  teamSize: number;
  activeRestingCount: number;
  maxResting: number;
  isMeResting: boolean;
  myAdmittedAt: string | null;
  members: RestingMemberStatus[];
}

export function useMealSlots() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channel = supabase
      .channel('meal-slots-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'meal_slots' },
        () => {
          queryClient.invalidateQueries({ queryKey: ['meal_slots'] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return useQuery({
    queryKey: ['meal_slots'],
    queryFn: async (): Promise<MealSlotItem[]> => {
      const { data, error } = await supabase
        .from('meal_slots')
        .select('id, day, meal_type, label, is_enabled, sort_order')
        .eq('is_enabled', true)
        .order('day', { ascending: true })
        .order('sort_order', { ascending: true });

      if (error) throw error;
      return (data ?? []) as MealSlotItem[];
    },
  });
}

export function useMyMealClaims() {
  const { user } = useSession();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`meal-claims-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'meal_claims',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['meal_claims', user.id] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient]);

  return useQuery({
    queryKey: ['meal_claims', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<MealClaimItem[]> => {
      const { data, error } = await supabase
        .from('meal_claims')
        .select('id, meal_slot_id, claimed_at')
        .eq('user_id', user!.id);

      if (error) throw error;
      return (data ?? []) as MealClaimItem[];
    },
  });
}

export function useTeamRestingStatus() {
  const { user } = useSession();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`resting-passes-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'resting_passes' },
        () => {
          queryClient.invalidateQueries({
            queryKey: ['resting_status', user.id],
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient]);

  return useQuery({
    queryKey: ['resting_status', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<TeamRestingStatus> => {
      const { data, error } = await supabase.rpc('get_my_team_resting_status');
      if (error) throw error;
      return data as unknown as TeamRestingStatus;
    },
  });
}
