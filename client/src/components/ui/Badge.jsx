const VARIANT_CLASSES = {
  neutral:
    'bg-[var(--fd-surface)] text-[var(--fd-text-secondary)] border border-[var(--fd-border)]',
  blue:
    'bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)] border border-[var(--fd-blue-tint-md)]',
  solid:
    'bg-[var(--fd-blue)] text-white border border-transparent',
};

/**
 * Status or count badge following the strict white/blue/neutral palette.
 */
export default function Badge({
  children,
  variant = 'neutral',
  className = '',
  ...props
}) {
  return (
    <span
      className={[
        'inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-[var(--fd-radius-sm)] whitespace-nowrap',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </span>
  );
}
