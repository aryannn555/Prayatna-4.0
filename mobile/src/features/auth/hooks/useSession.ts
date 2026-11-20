import { useEffect, useState, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, type AppMetadata } from '@/lib/supabase';

export type UserRole = 'participant' | 'judge' | 'admin';

export interface UseSessionReturn {
  session: Session | null;
  user: User | null;
  role: UserRole | null;
  mustChangePassword: boolean;
  isLoading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export function useSession(): UseSessionReturn {
  const [session, setSession] = useState<Session | null>(null);
  const [profileMustChange, setProfileMustChange] = useState<boolean | null>(null);
  const [profileRole, setProfileRole] = useState<UserRole | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = useCallback(async (uid: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('must_change_password, role')
        .eq('id', uid)
        .single();

      if (!error && data) {
        setProfileMustChange(Boolean(data.must_change_password));
        if (data.role) {
          setProfileRole(data.role as UserRole);
        }
      }
    } catch (err) {
      console.warn('Could not load profile in useSession:', err);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    // Fetch initial session from secure store
    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      if (mounted) {
        setSession(initialSession);
        if (initialSession?.user?.id) {
          void fetchProfile(initialSession.user.id).finally(() => {
            if (mounted) setIsLoading(false);
          });
        } else {
          setIsLoading(false);
        }
      }
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (mounted) {
        setSession(newSession);
        if (newSession?.user?.id) {
          void fetchProfile(newSession.user.id).finally(() => {
            if (mounted) setIsLoading(false);
          });
        } else {
          setProfileMustChange(null);
          setProfileRole(null);
          setIsLoading(false);
        }
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const user = session?.user ?? null;
  const appMetadata = (user?.app_metadata ?? {}) as AppMetadata;

  const role = profileRole ?? (appMetadata.role as UserRole | undefined) ?? null;
  const mustChangePassword = Boolean(
    profileMustChange !== null
      ? profileMustChange
      : (appMetadata.must_change_password ?? user?.user_metadata?.must_change_password)
  );

  const refreshProfile = useCallback(async () => {
    if (session?.user?.id) {
      await fetchProfile(session.user.id);
    }
  }, [session?.user?.id, fetchProfile]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfileMustChange(null);
    setProfileRole(null);
  }, []);

  return {
    session,
    user,
    role,
    mustChangePassword,
    isLoading,
    signOut,
    refreshProfile,
  };
}
