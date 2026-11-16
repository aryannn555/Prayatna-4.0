import { useState, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type AnnouncementRow = Database['public']['Tables']['announcements']['Row'];

export const ANNOUNCEMENTS_QUERY_KEY = ['announcements'] as const;
const LAST_SEEN_STORAGE_KEY = 'PRAYATNA_LAST_SEEN_ANNOUNCEMENT_TIME';

export async function fetchAnnouncements(): Promise<AnnouncementRow[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .order('pinned', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export function useAnnouncements() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channelName = `announcements_${Math.random().toString(36).slice(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'announcements' },
        () => {
          void queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_QUERY_KEY });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return useQuery({
    queryKey: ANNOUNCEMENTS_QUERY_KEY,
    queryFn: fetchAnnouncements,
  });
}

export function useUnreadAnnouncements(announcements?: AnnouncementRow[]) {
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function checkLastSeen() {
      if (!announcements || announcements.length === 0) {
        if (mounted) setHasUnread(false);
        return;
      }

      try {
        const lastSeen = await AsyncStorage.getItem(LAST_SEEN_STORAGE_KEY);
        if (!lastSeen) {
          if (mounted) setHasUnread(true);
          return;
        }

        const latestTime = new Date(announcements[0].created_at).getTime();
        const seenTime = new Date(lastSeen).getTime();

        if (mounted) {
          setHasUnread(latestTime > seenTime);
        }
      } catch {
        if (mounted) setHasUnread(false);
      }
    }

    void checkLastSeen();

    return () => {
      mounted = false;
    };
  }, [announcements]);

  const markAsRead = useCallback(async () => {
    try {
      await AsyncStorage.setItem(LAST_SEEN_STORAGE_KEY, new Date().toISOString());
      setHasUnread(false);
    } catch {
      // Ignore storage error
    }
  }, []);

  return { hasUnread, markAsRead };
}
