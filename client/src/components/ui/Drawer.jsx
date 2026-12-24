import { useEffect } from 'react';
import { X } from 'lucide-react';
import Button from './Button.jsx';

const WIDTH_CLASSES = {
  md: 'max-w-[480px]',
  lg: 'max-w-[600px]',
};

/**
 * Right-side detail drawer for inspecting or editing items without leaving the view.
 */
export default function Drawer({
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
      className="fixed inset-0 z-[var(--fd-z-drawer)] flex justify-end bg-black/20"
      onClick={onClose}
    >
      <aside
        className={[
          'w-full h-full bg-[var(--fd-surface)] border-l border-[var(--fd-border)] shadow-[var(--fd-shadow-modal)] flex flex-col',
          WIDTH_CLASSES[size] || WIDTH_CLASSES.md,
        ].join(' ')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--fd-border)]">
          <h2 className="text-base font-semibold text-[var(--fd-text-primary)] truncate">
            {title}
          </h2>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close drawer">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--fd-border)]">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
}
