import { useEffect, useRef, useState } from 'react';

/**
 * Accessible dropdown/popover container with outside-click and Escape handling.
 */
export default function Dropdown({
  trigger,
  children,
  align = 'left',
  className = '',
  menuClassName = '',
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const alignClass = align === 'right' ? 'right-0' : 'left-0';

  return (
    <div
      ref={containerRef}
      className={['relative inline-block', className].filter(Boolean).join(' ')}
    >
      <div onClick={() => setOpen((prev) => !prev)}>{trigger}</div>
      {open && (
        <div
          className={[
            'absolute mt-1.5 min-w-48 bg-[var(--fd-surface)] border border-[var(--fd-border)] rounded-[var(--fd-radius-lg)] z-[var(--fd-z-dropdown)] py-1',
            'shadow-[var(--fd-shadow-popover)]',
            alignClass,
            menuClassName,
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {typeof children === 'function' ? children({ close: () => setOpen(false) }) : children}
        </div>
      )}
    </div>
  );
}
