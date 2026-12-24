/**
 * Semantic priority SVG indicators (Highest, High, Medium, Low, Lowest).
 * Semantic colors are scoped strictly to these SVG strokes.
 */
export default function PriorityIcon({ priority = 'medium', size = 16, className = '' }) {
  const normalized = String(priority).toLowerCase();

  if (normalized === 'highest') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-label="Highest priority"
        className={['shrink-0', className].filter(Boolean).join(' ')}
      >
        <path
          d="M4 7.5L8 3.5L12 7.5M4 11.8L8 7.8L12 11.8"
          stroke="var(--fd-svg-priority-highest)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (normalized === 'high') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-label="High priority"
        className={['shrink-0', className].filter(Boolean).join(' ')}
      >
        <path
          d="M4 9.5L8 5.5L12 9.5"
          stroke="var(--fd-svg-priority-high)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (normalized === 'lowest') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-label="Lowest priority"
        className={['shrink-0', className].filter(Boolean).join(' ')}
      >
        <path
          d="M4 4.2L8 8.2L12 4.2M4 8.5L8 12.5L12 8.5"
          stroke="var(--fd-svg-priority-lowest)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (normalized === 'low') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-label="Low priority"
        className={['shrink-0', className].filter(Boolean).join(' ')}
      >
        <path
          d="M4 6.5L8 10.5L12 6.5"
          stroke="var(--fd-svg-priority-low)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-label="Medium priority"
      className={['shrink-0', className].filter(Boolean).join(' ')}
    >
      <path
        d="M3.5 6.2H12.5M3.5 9.8H12.5"
        stroke="var(--fd-svg-priority-medium)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
