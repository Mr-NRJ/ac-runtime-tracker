import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'destructive' | 'ghost';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary shadow-sm hover:opacity-90',
  secondary:
    'bg-surface-low text-primary border border-outline-variant hover:bg-primary-container dark:bg-surface-high',
  destructive: 'bg-error text-on-error shadow-sm hover:opacity-90',
  ghost: 'text-on-surface-variant hover:bg-surface-high',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  icon?: ReactNode;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  icon,
  fullWidth,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-6 py-2 font-body text-label-lg transition-opacity duration-100 disabled:pointer-events-none disabled:opacity-40 ${VARIANTS[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: 'neutral' | 'danger';
  filled?: boolean;
}

/** Round icon-only button. 44×44 minimum touch target. */
export function IconButton({
  label,
  tone = 'neutral',
  filled,
  className = '',
  children,
  type = 'button',
  ...rest
}: IconButtonProps) {
  const toneClass =
    tone === 'danger'
      ? 'text-error hover:bg-error-container'
      : 'text-on-surface-variant hover:bg-surface-high dark:hover:bg-surface-highest';
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors duration-100 ${filled ? 'bg-surface-low dark:bg-surface-high' : ''} ${toneClass} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
