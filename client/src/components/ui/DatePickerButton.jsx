import { useRef } from 'react';
import { Calendar, X } from 'lucide-react';

/**
 * Clickable date button that directly opens the browser's native calendar picker
 * without an intermediate popover.
 */
export default function DatePickerButton({
  value = '',
  onChange,
  placeholder = 'Select date',
  displayValue,
  ariaLabel,
  variant = 'pill',
  allowClear = true,
  className = '',
}) {
  const inputRef = useRef(null);

  function openPicker() {
    const el = inputRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // Fallback if browser restricts showPicker
      }
    }
    el.focus();
    el.click();
  }

  const buttonClasses =
    variant === 'inline'
      ? 'inline-flex items-center gap-2 h-8 px-2.5 text-sm text-[var(--fd-text-primary)] border border-transparent hover:border-[var(--fd-border)] hover:bg-[var(--fd-blue-tint-sm)] rounded-[var(--fd-radius-md)] cursor-pointer transition-colors'
      : 'inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-[var(--fd-text-primary)] border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer transition-colors';

  const label = displayValue || value || placeholder;

  return (
    <div className={['relative inline-flex items-center', className].filter(Boolean).join(' ')}>
      <button
        type="button"
        aria-label={ariaLabel || placeholder}
        onClick={openPicker}
        className={buttonClasses}
      >
        <Calendar className="h-3.5 w-3.5 text-[var(--fd-text-muted)] shrink-0" />
        <span className={!value ? 'text-[var(--fd-text-muted)]' : ''}>{label}</span>
        {allowClear && value && (
          <span
            role="button"
            tabIndex={0}
            aria-label={`Clear ${ariaLabel || placeholder}`}
            onClick={(e) => {
              e.stopPropagation();
              onChange?.('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onChange?.('');
              }
            }}
            className="ml-0.5 rounded p-0.5 text-[var(--fd-text-muted)] hover:text-[var(--fd-text-primary)] hover:bg-[var(--fd-surface-muted)]"
          >
            <X className="h-3 w-3" />
          </span>
        )}
      </button>

      <input
        ref={inputRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        className="absolute inset-0 w-full h-full opacity-0 pointer-events-none"
      />
    </div>
  );
}
