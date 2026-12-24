import { useEffect, useState } from 'react';

const SIZE_CLASSES = {
  xs: 'h-5 w-5 text-[10px]',
  sm: 'h-6 w-6 text-[11px]',
  md: 'h-7 w-7 text-xs',
  lg: 'h-8 w-8 text-xs',
};

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Circular user avatar displaying image when provided, or initials fallback.
 */
export default function Avatar({
  name = '',
  src = '',
  size = 'sm',
  variant = 'blue',
  className = '',
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const colorClass =
    variant === 'neutral'
      ? 'bg-[var(--fd-surface)] text-[var(--fd-text-secondary)] border border-[var(--fd-border-strong)]'
      : 'bg-[var(--fd-blue)] text-white';

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={name || 'User avatar'}
        title={name}
        onError={() => setImgFailed(true)}
        className={[
          'inline-block rounded-full object-cover shrink-0 select-none border border-[var(--fd-border)] bg-[var(--fd-surface)]',
          SIZE_CLASSES[size] || SIZE_CLASSES.sm,
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      />
    );
  }

  return (
    <span
      title={name}
      aria-label={name || 'User avatar'}
      className={[
        'inline-flex items-center justify-center rounded-full font-semibold shrink-0 select-none',
        SIZE_CLASSES[size] || SIZE_CLASSES.sm,
        colorClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {getInitials(name)}
    </span>
  );
}
