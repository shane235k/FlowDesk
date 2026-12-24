/**
 * Standard text input with optional label, leading icon, and helper/error message.
 */
export default function Input({
  label,
  id,
  icon: Icon,
  error,
  helperText,
  className = '',
  inputClassName = '',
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
      <div className="relative flex items-center">
        {Icon && (
          <Icon className="absolute left-2.5 h-4 w-4 text-[var(--fd-text-muted)] pointer-events-none" />
        )}
        <input
          id={id}
          className={[
            'w-full h-9 bg-[var(--fd-surface)] text-sm text-[var(--fd-text-primary)] placeholder:text-[var(--fd-text-muted)]',
            'border rounded-[var(--fd-radius-md)] transition-colors',
            'focus:outline-none focus:border-[var(--fd-blue)] focus:ring-2 focus:ring-[var(--fd-blue-ring)]',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            Icon ? 'pl-8 pr-3' : 'px-3',
            error ? 'border-[var(--fd-text-primary)]' : 'border-[var(--fd-border)]',
            inputClassName,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
          onClick={(e) => {
            if (props.type === 'date' && typeof e.currentTarget.showPicker === 'function') {
              try {
                e.currentTarget.showPicker();
              } catch {
                // Ignore if browser restricts showPicker
              }
            }
            props.onClick?.(e);
          }}
        />
      </div>
      {error && (
        <span className="text-xs font-medium text-[var(--fd-text-primary)]">{error}</span>
      )}
      {!error && helperText && (
        <span className="text-xs text-[var(--fd-text-muted)]">{helperText}</span>
      )}
    </div>
  );
}
