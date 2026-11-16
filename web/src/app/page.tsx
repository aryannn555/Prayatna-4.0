import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const role = user.app_metadata?.role;
  if (role === 'admin') {
    redirect('/admin');
  } else if (role === 'judge') {
    redirect('/judge');
  } else {
    redirect('/login');
  }
}
