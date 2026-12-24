/**
 * Semantic work-type SVG icons inspired by Jira (Task, Story, Epic, Bug).
 * Semantic colors are scoped strictly to these SVG indicators.
 */
export default function WorkTypeIcon({ type = 'task', size = 16, className = '' }) {
  const normalized = String(type).toLowerCase();

  if (normalized === 'epic') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-label="Epic"
        className={['shrink-0', className].filter(Boolean).join(' ')}
      >
        <rect x="1" y="1" width="14" height="14" rx="3" fill="var(--fd-svg-epic)" />
        <path
          d="M8.8 3.5L4.8 8.6H7.9L7.2 12.5L11.2 7.4H8.1L8.8 3.5Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (normalized === 'story') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-label="Story"
        className={['shrink-0', className].filter(Boolean).join(' ')}
      >
        <rect x="1" y="1" width="14" height="14" rx="3" fill="var(--fd-svg-story)" />
        <path
          d="M5 4.2C5 3.87 5.27 3.6 5.6 3.6H10.4C10.73 3.6 11 3.87 11 4.2V12.2L8 10.2L5 12.2V4.2Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (normalized === 'bug') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-label="Bug"
        className={['shrink-0', className].filter(Boolean).join(' ')}
      >
        <rect x="1" y="1" width="14" height="14" rx="3" fill="var(--fd-svg-bug)" />
        <circle cx="8" cy="8" r="2.6" fill="#FFFFFF" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-label="Task"
      className={['shrink-0', className].filter(Boolean).join(' ')}
    >
      <rect x="1" y="1" width="14" height="14" rx="3" fill="var(--fd-svg-task)" />
      <path
        d="M4.8 8.2L7 10.4L11.4 5.8"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
