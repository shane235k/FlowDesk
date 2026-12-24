import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-[var(--fd-blue)] text-white border border-transparent hover:bg-[var(--fd-blue-hover)] active:bg-[var(--fd-blue-active)]',
  secondary:
    'bg-[var(--fd-surface)] text-[var(--fd-text-primary)] border border-[var(--fd-border)] hover:bg-[var(--fd-blue-tint-sm)] hover:border-[var(--fd-border-strong)]',
  ghost:
    'bg-transparent text-[var(--fd-text-secondary)] border border-transparent hover:bg-[var(--fd-blue-tint-sm)] hover:text-[var(--fd-text-primary)]',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
  lg: 'h-10 px-4 text-sm gap-2',
  icon: 'h-9 w-9 p-0 justify-center',
  'icon-sm': 'h-8 w-8 p-0 justify-center',
};

/**
 * Reusable button component adhering to the strict white/blue/neutral palette.
 */
export default function Button({
  children,
  variant = 'secondary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  className = '',
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={[
        'inline-flex items-center justify-center font-medium rounded-[var(--fd-radius-md)] transition-colors cursor-pointer select-none',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.secondary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
