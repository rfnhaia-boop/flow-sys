import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { clsx } from 'clsx';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  children: ReactNode;
}

export function Button({ variant = 'primary', size = 'md', loading, children, className, disabled, ...props }: Props) {
  const variantStyle: React.CSSProperties =
    variant === 'primary'   ? { background: 'var(--gold)', color: 'var(--bg)' } :
    variant === 'secondary' ? { background: 'var(--bg3)', color: 'var(--text-muted)', border: '1px solid var(--line)' } :
    variant === 'ghost'     ? { color: 'var(--text-faint)' } :
    {};

  return (
    <button
      {...props}
      disabled={disabled || loading}
      style={variant !== 'danger' ? variantStyle : undefined}
      className={clsx(
        'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-200 focus:outline-none',
        {
          'active:scale-95': variant === 'primary',
          'bg-red-500 hover:bg-red-600 text-white': variant === 'danger',
          'px-3 py-1.5 text-sm': size === 'sm',
          'px-5 py-2.5 text-sm': size === 'md',
          'px-7 py-3.5 text-base': size === 'lg',
          'opacity-60 cursor-not-allowed': disabled || loading,
        },
        className
      )}
    >
      {loading && <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />}
      {children}
    </button>
  );
}
