'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ShieldCheck, LogOut, ArrowLeft } from 'lucide-react';

interface JudgeHeaderProps {
  judgeCode: string;
  displayName?: string;
  submittedCount: number;
  totalAssigned: number;
  backHref?: string;
}

export function JudgeHeader({
  judgeCode,
  displayName,
  submittedCount,
  totalAssigned,
  backHref,
}: JudgeHeaderProps) {
  const router = useRouter();

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const isComplete = totalAssigned > 0 && submittedCount === totalAssigned;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-line px-4 py-3 sm:px-6">
      <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
        {/* Left branding / Back button */}
        <div className="flex items-center gap-2.5">
          {backHref ? (
            <Link
              href={backHref}
              className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-ink hover:bg-bg transition-colors"
              aria-label="Back to team list"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
          ) : (
            <div className="w-9 h-9 rounded-hero bg-accent text-white flex items-center justify-center shrink-0 shadow-xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
          )}

          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold tracking-wider uppercase text-accent">
                JUDGE - {judgeCode}
              </span>
            </div>
            {displayName && (
              <div className="text-xs text-muted truncate max-w-[160px] sm:max-w-[240px]">
                {displayName}
              </div>
            )}
          </div>
        </div>

        {/* Right badges & Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {totalAssigned > 0 && (
            <div
              className={`px-2.5 py-1 rounded-pill text-xs font-semibold flex items-center gap-1.5 ${
                isComplete
                  ? 'bg-successSoft text-success'
                  : 'bg-accentSoft text-accent'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              <span>
                {submittedCount} of {totalAssigned} submitted
              </span>
            </div>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            className="h-10 min-w-[44px] px-2.5 text-muted hover:text-danger hover:bg-danger/5"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline text-xs ml-1">Sign Out</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
