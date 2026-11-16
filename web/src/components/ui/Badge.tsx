import React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'accent' | 'neutral' | 'success' | 'warning' | 'danger' | 'live';
  className?: string;
}

export function Badge({ children, variant = 'neutral', className }: BadgeProps) {
  const variantStyles = {
    accent: 'bg-accent-soft text-accent border-accent-border',
    neutral: 'bg-[#F0F2F5] text-muted border-line',
    success: 'bg-success-soft text-success border-[#BEE7D1]',
    warning: 'bg-warning-soft text-warning border-[#FDE29F]',
    danger: 'bg-danger-soft text-danger border-[#F9C3C5]',
    live: 'bg-success-soft text-success border-[#BEE7D1] font-semibold',
  }[variant];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border tracking-wide uppercase',
        variantStyles,
        className
      )}
    >
      {variant === 'live' && (
        <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
      )}
      {children}
    </span>
  );
}
