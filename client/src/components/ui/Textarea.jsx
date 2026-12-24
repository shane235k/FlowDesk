/**
 * Multi-line textarea matching Input styling tokens.
 */
export default function Textarea({
  label,
  id,
  error,
  helperText,
  rows = 3,
  className = '',
  ...props
}) {
  return (
    <div className={['flex flex-col gap-1', className].filter(Boolean).join(' ')}>
      {label && (
        <label
          htmlFor={id}
          className="text-xs font-semibold text-[var(--fd-text-secondary)]"
        >
          {label}
        </label>
      )}
      <textarea
        id={id}
        rows={rows}
        className={[
          'w-full px-3 py-2 bg-[var(--fd-surface)] text-sm text-[var(--fd-text-primary)] placeholder:text-[var(--fd-text-muted)]',
          'border rounded-[var(--fd-radius-md)] transition-colors resize-y',
          'focus:outline-none focus:border-[var(--fd-blue)] focus:ring-2 focus:ring-[var(--fd-blue-ring)]',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          error ? 'border-[var(--fd-text-primary)]' : 'border-[var(--fd-border)]',
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      />
      {error && (
        <span className="text-xs font-medium text-[var(--fd-text-primary)]">{error}</span>
      )}
      {!error && helperText && (
        <span className="text-xs text-[var(--fd-text-muted)]">{helperText}</span>
      )}
    </div>
  );
}
