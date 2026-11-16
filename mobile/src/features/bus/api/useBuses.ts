import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type Bus = Database['public']['Tables']['buses']['Row'];
export type BusStop = Database['public']['Tables']['bus_stops']['Row'];
export type BusAnnouncement = Database['public']['Tables']['announcements']['Row'];

export const BUSES_QUERY_KEY = ['buses'] as const;
export const BUS_STOPS_QUERY_KEY = ['bus_stops'] as const;
export const BUS_ANNOUNCEMENTS_QUERY_KEY = ['bus_announcements'] as const;
export const USER_BUS_PROFILE_QUERY_KEY = ['user_bus_profile'] as const;

/**
 * Fetches all bus routes.
 */
export function useBuses() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channelName = `buses_${Math.random().toString(36).slice(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'buses' },
        () => {
          void queryClient.invalidateQueries({ queryKey: BUSES_QUERY_KEY });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return useQuery<Bus[]>({
    queryKey: BUSES_QUERY_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('buses')
        .select('*')
        .order('name', { ascending: true });

      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });
}

/**
 * Fetches all bus stops ordered by seq.
 */
export function useBusStops(busId?: string | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channelName = `bus_stops_${Math.random().toString(36).slice(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bus_stops' },
        () => {
          void queryClient.invalidateQueries({ queryKey: BUS_STOPS_QUERY_KEY });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return useQuery<BusStop[]>({
    queryKey: [...BUS_STOPS_QUERY_KEY, busId],
    queryFn: async () => {
      let query = supabase
        .from('bus_stops')
        .select('*')
        .order('seq', { ascending: true });

      if (busId) {
        query = query.eq('bus_id', busId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });
}

export interface UserBusProfile {
  busId: string | null;
  boardingStopId: string | null;
  busName: string | null;
  boardingStopName: string | null;
  departsAt: string | null;
}

/**
 * Fetches the user's assigned bus and boarding stop.
 */
export function useUserBusProfile(userId?: string) {
  return useQuery<UserBusProfile>({
    queryKey: [...USER_BUS_PROFILE_QUERY_KEY, userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) {
        return {
          busId: null,
          boardingStopId: null,
          busName: null,
          boardingStopName: null,
          departsAt: null,
        };
      }

      const { data: profile, error: profError } = await supabase
        .from('profiles')
        .select('bus_id, boarding_stop_id')
        .eq('id', userId)
        .single();

      if (profError || !profile) {
        return {
          busId: null,
          boardingStopId: null,
          busName: null,
          boardingStopName: null,
          departsAt: null,
        };
      }

      let busName: string | null = null;
      let boardingStopName: string | null = null;
      let departsAt: string | null = null;

      if (profile.bus_id) {
        const { data: bus } = await supabase
          .from('buses')
          .select('name')
          .eq('id', profile.bus_id)
          .single();
        if (bus) busName = bus.name;
      }

      if (profile.boarding_stop_id) {
        const { data: stop } = await supabase
          .from('bus_stops')
          .select('name, departs_at')
          .eq('id', profile.boarding_stop_id)
          .single();
        if (stop) {
          boardingStopName = stop.name;
          departsAt = stop.departs_at;
        }
      }

      return {
        busId: profile.bus_id,
        boardingStopId: profile.boarding_stop_id,
        busName,
        boardingStopName,
        departsAt,
      };
    },
    staleTime: 60_000,
  });
}

/**
 * Fetches announcements for a given bus in the last 3 hours.
 */
export function useBusAnnouncements(busId: string | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channelName = `announcements_bus_${Math.random().toString(36).slice(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'announcements' },
        () => {
          void queryClient.invalidateQueries({ queryKey: BUS_ANNOUNCEMENTS_QUERY_KEY });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return useQuery<BusAnnouncement | null>({
    queryKey: [...BUS_ANNOUNCEMENTS_QUERY_KEY, busId],
    enabled: Boolean(busId),
    queryFn: async () => {
      if (!busId) return null;

      // Filter in last 3 hours
      const threeHoursAgo = new Date(Date.now() - 3 * 3600 * 1000).toISOString();

      const { data, error } = await supabase
        .from('announcements')
        .select('*')
        .eq('bus_id', busId)
        .gte('created_at', threeHoursAgo)
        .order('created_at', { ascending: false })
        .limit(1);

      if (error || !data || data.length === 0) {
        return null;
      }

      return data[0];
    },
    staleTime: 30_000,
  });
}

export { hasStopDeparted } from '../utils/stopTiming';
