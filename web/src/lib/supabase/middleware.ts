import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/types/database';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: any }[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  // Protect /admin routes -> role must be 'admin'
  if (path.startsWith('/admin')) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('redirect', path);
      return NextResponse.redirect(url);
    }

    const role = user.app_metadata?.role;
    if (role !== 'admin') {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('error', 'unauthorized_admin');
      return NextResponse.redirect(url);
    }
  }

  // Protect /judge routes -> role must be 'judge' or 'admin'
  if (path.startsWith('/judge')) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('redirect', path);
      return NextResponse.redirect(url);
    }

    const role = user.app_metadata?.role;
    if (role !== 'judge' && role !== 'admin') {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('error', 'unauthorized_judge');
      return NextResponse.redirect(url);
    }

    // Force password change on first use for judges
    if (role === 'judge') {
      const mustChangePassword =
        user.app_metadata?.must_change_password !== false;

      if (mustChangePassword && path !== '/judge/change-password') {
        const url = request.nextUrl.clone();
        url.pathname = '/judge/change-password';
        return NextResponse.redirect(url);
      }

      if (!mustChangePassword && path === '/judge/change-password') {
        const url = request.nextUrl.clone();
        url.pathname = '/judge';
        return NextResponse.redirect(url);
      }
    }
  }

  // If already logged in and visiting /login:
  if (path === '/login' && user) {
    const role = user.app_metadata?.role;
    if (role === 'admin') {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
    if (role === 'judge') {
      return NextResponse.redirect(new URL('/judge', request.url));
    }
  }

  return supabaseResponse;
}
