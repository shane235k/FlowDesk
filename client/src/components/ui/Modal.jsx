import { useEffect } from 'react';
import { X } from 'lucide-react';
import Button from './Button.jsx';

const MAX_WIDTH_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

/**
 * Centered modal dialog with sticky header, scrollable body, and optional footer.
 */
export default function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
}) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose?.();
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[var(--fd-z-modal)] flex items-center justify-center p-4 bg-black/25"
      onClick={onClose}
    >
      <div
        className={[
          'w-full bg-[var(--fd-surface)] border border-[var(--fd-border)] rounded-[var(--fd-radius-xl)] shadow-[var(--fd-shadow-modal)] flex flex-col max-h-[85vh]',
          MAX_WIDTH_CLASSES[size] || MAX_WIDTH_CLASSES.md,
        ].join(' ')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--fd-border)]">
          <h2 className="text-base font-semibold text-[var(--fd-text-primary)]">
            {title}
          </h2>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--fd-border)]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
