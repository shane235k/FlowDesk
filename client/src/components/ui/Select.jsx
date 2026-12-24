import { ChevronDown } from 'lucide-react';

/**
 * Select dropdown styled consistently for forms and compact table/toolbar filters.
 */
export default function Select({
  label,
  id,
  options = [],
  size = 'md',
  error,
  className = '',
  ...props
}) {
  const heightClass = size === 'sm' ? 'h-8 text-xs pl-2.5 pr-7' : 'h-9 text-sm pl-3 pr-8';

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
      <div className="relative inline-flex items-center">
        <select
          id={id}
          className={[
            'w-full appearance-none bg-[var(--fd-surface)] text-[var(--fd-text-primary)]',
            'border rounded-[var(--fd-radius-md)] transition-colors cursor-pointer',
            'focus:outline-none focus:border-[var(--fd-blue)] focus:ring-2 focus:ring-[var(--fd-blue-ring)]',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            heightClass,
            error ? 'border-[var(--fd-text-primary)]' : 'border-[var(--fd-border)]',
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[var(--fd-text-muted)]" />
      </div>
      {error && (
        <span className="text-xs font-medium text-[var(--fd-text-primary)]">{error}</span>
      )}
    </div>
  );
}
