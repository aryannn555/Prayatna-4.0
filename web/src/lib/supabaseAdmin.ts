import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { createClient as createServerUserClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !serviceRoleKey) {
  // During static builds or missing env, log a clear warning instead of crashing outright
  if (process.env.NODE_ENV !== 'production') {
    console.warn('supabaseAdmin: SUPABASE_SERVICE_ROLE_KEY or SUPABASE_URL is missing in environment.');
  }
}

/**
 * Privileged Supabase client using the Service Role Key.
 * Protected by 'server-only' - cannot be bundled or imported into client components.
 */
export const supabaseAdmin = createClient<Database>(
  supabaseUrl || 'https://placeholder.supabase.co',
  serviceRoleKey || 'placeholder-service-role-key',
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);

/**
 * Verifies that the caller of a Server Action is authenticated and possesses the 'admin' role.
 * Throws an error or returns user info if authorized.
 */
export async function verifyAdminCaller() {
  const userClient = await createServerUserClient();
  const {
    data: { user },
    error,
  } = await userClient.auth.getUser();

  if (error || !user) {
    throw new Error('Unauthorized: Authentication required.');
  }

  const role = user.app_metadata?.role;
  if (role !== 'admin') {
    throw new Error('Forbidden: Admin role required for this action.');
  }

  return user;
}

/**
 * Verifies that the caller is a judge or admin.
 */
export async function verifyJudgeCaller() {
  const userClient = await createServerUserClient();
  const {
    data: { user },
    error,
  } = await userClient.auth.getUser();

  if (error || !user) {
    throw new Error('Unauthorized: Authentication required.');
  }

  const role = user.app_metadata?.role;
  if (role !== 'judge' && role !== 'admin') {
    throw new Error('Forbidden: Judge or Admin role required.');
  }

  return user;
}
