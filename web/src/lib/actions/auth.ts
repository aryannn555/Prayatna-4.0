'use server';

import { createClient } from '@/lib/supabase/server';

export async function loginWithCredentials(formData: {
  identifier: string;
  password: string;
}) {
  let normalizedEmail = formData.identifier.trim().toLowerCase();

  // Server-side translation: if judge code (e.g. J-03), convert to hidden internal email
  if (!normalizedEmail.includes('@')) {
    const sanitizedCode = normalizedEmail.replace(/[^a-z0-9]/g, '');
    normalizedEmail = `${sanitizedCode}@judges.prayatna.local`;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password: formData.password,
  });

  if (error || !data.user) {
    return { error: error?.message || 'Invalid credentials' };
  }

  const role = data.user.app_metadata?.role;
  const mustChangePassword =
    data.user.app_metadata?.must_change_password !== false;

  if (role === 'admin') {
    return { success: true, redirectUrl: '/admin' };
  }

  if (role === 'judge') {
    return {
      success: true,
      redirectUrl: mustChangePassword ? '/judge/change-password' : '/judge',
    };
  }

  // Any other role is unauthorized on this web portal
  await supabase.auth.signOut();
  return {
    error: 'Access denied: This portal is restricted to Prayatna Admins and Judges.',
  };
}
