import React from 'react';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      loading = false,
      isLoading,
      disabled,
      icon,
      children,
      ...props
    },
    ref
  ) => {
    const isActuallyLoading = isLoading !== undefined ? isLoading : loading;
    const baseStyles =
      'inline-flex items-center justify-center font-medium rounded-small transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:pointer-events-none select-none';

    const variantStyles = {
      primary: 'bg-accent text-white hover:bg-[#3730A3] shadow-sm',
      secondary:
        'bg-card text-ink border border-line hover:bg-[#F9FAFB] shadow-xs',
      ghost: 'bg-transparent text-ink hover:bg-black/5',
      danger: 'bg-danger text-white hover:bg-[#C93B40] shadow-sm',
    }[variant];

    const sizeStyles = {
      sm: 'h-8 px-3 text-xs gap-1.5',
      md: 'h-10 px-4 text-sm gap-2',
      lg: 'h-12 px-6 text-base gap-2.5',
    }[size];

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variantStyles, sizeStyles, className)}
        disabled={disabled || isActuallyLoading}
        {...props}
      >
        {isActuallyLoading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          icon && <span className="shrink-0">{icon}</span>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
