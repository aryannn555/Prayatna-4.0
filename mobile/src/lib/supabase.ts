import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';
import { LargeSecureStoreAdapter } from './secureStorage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export interface AppMetadata {
  role?: 'participant' | 'judge' | 'admin';
  must_change_password?: boolean;
  [key: string]: unknown;
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: LargeSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
