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
}

export function useSession(): UseSessionReturn {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    // Fetch initial session from secure store
    supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      if (mounted) {
        setSession(initialSession);
        setIsLoading(false);
      }
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (mounted) {
        setSession(newSession);
        setIsLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const user = session?.user ?? null;
  const appMetadata = (user?.app_metadata ?? {}) as AppMetadata;

  const role = (appMetadata.role as UserRole | undefined) ?? null;
  const mustChangePassword = Boolean(
    appMetadata.must_change_password ?? user?.user_metadata?.must_change_password
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return {
    session,
    user,
    role,
    mustChangePassword,
    isLoading,
    signOut,
  };
}
