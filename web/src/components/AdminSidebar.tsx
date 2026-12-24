'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  ShieldAlert,
  Award,
  Calendar,
  FileCode2,
  Bell,
  Bus,
  Users2,
  LogOut,
  Utensils,
  BedDouble,
  QrCode,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

const navItems = [
  { name: 'Overview', href: '/admin', icon: LayoutDashboard },
  { name: 'Participants', href: '/admin/participants', icon: Users },
  { name: 'Teams', href: '/admin/teams', icon: Users2 },
  { name: 'Judges', href: '/admin/judges', icon: ShieldAlert },
  { name: 'Scores', href: '/admin/scores', icon: Award },
  { name: 'Schedule', href: '/admin/schedule', icon: Calendar },
  { name: 'Problem statements', href: '/admin/problems', icon: FileCode2 },
  { name: 'Announcements', href: '/admin/announcements', icon: Bell },
  { name: 'Bus routes', href: '/admin/bus', icon: Bus },
  { name: 'Meal passes', href: '/admin/meals', icon: Utensils },
  { name: 'Resting room', href: '/admin/resting', icon: BedDouble },
  { name: 'QR Scanner', href: '/admin/scanner', icon: QrCode },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.replace('/login');
    router.refresh();
  };

  return (
    <aside className="w-64 shrink-0 bg-card border-r border-line flex flex-col h-screen sticky top-0">
      {/* Brand Header */}
      <div className="p-6 border-b border-line flex items-center justify-between">
        <div>
          <span className="text-[11px] font-semibold text-accent uppercase tracking-widest block">
            PRAYATNA 4.0
          </span>
          <h1 className="text-base font-bold text-ink tracking-tight">
            Admin Console
          </h1>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const isActive =
            item.href === '/admin'
              ? pathname === '/admin'
              : pathname.startsWith(item.href);

          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3.5 py-2.5 rounded-small text-sm font-medium transition-colors',
                isActive
                  ? 'bg-accent text-white shadow-xs'
                  : 'text-muted hover:text-ink hover:bg-[#F0F2F5]'
              )}
            >
              <Icon className="w-4 h-4 shrink-0 stroke-[1.8]" />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer / Sign Out */}
      <div className="p-4 border-t border-line">
        <button
          onClick={handleSignOut}
          className="flex items-center gap-3 px-3 py-2 w-full rounded-small text-sm font-medium text-danger hover:bg-danger-soft transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
