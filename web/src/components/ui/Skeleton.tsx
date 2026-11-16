import React from 'react';
import { cn } from '@/lib/utils';

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-md bg-[#E6E8EE]/70', className)}
      {...props}
    />
  );
}

export function TableSkeleton({
  rows = 5,
  cols = 4,
  columns,
}: {
  rows?: number;
  cols?: number;
  columns?: number;
}) {
  const actualCols = columns ?? cols;
  return (
    <div className="space-y-2 w-full p-4">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4 items-center">
          {Array.from({ length: actualCols }).map((_, c) => (
            <Skeleton key={c} className="h-8 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}
