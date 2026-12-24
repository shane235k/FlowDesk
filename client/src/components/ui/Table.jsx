/**
 * Jira-inspired dense table primitives with crisp 1px borders.
 */
export function Table({ children, className = '' }) {
  return (
    <div
      className={[
        'w-full overflow-x-auto bg-[var(--fd-surface)] border border-[var(--fd-border)] rounded-[var(--fd-radius-lg)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  );
}

export function TableHead({ children, className = '' }) {
  return (
    <thead
      className={[
        'bg-[var(--fd-surface)] border-b border-[var(--fd-border)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </thead>
  );
}

export function TableBody({ children, className = '' }) {
  return (
    <tbody className={['divide-y divide-[var(--fd-divider)]', className].filter(Boolean).join(' ')}>
      {children}
    </tbody>
  );
}

export function TableRow({ children, className = '', ...props }) {
  return (
    <tr
      className={[
        'h-10 transition-colors hover:bg-[var(--fd-blue-tint-sm)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </tr>
  );
}

export function TableHeaderCell({ children, className = '', ...props }) {
  return (
    <th
      className={[
        'px-3 py-2 text-xs font-semibold text-[var(--fd-text-secondary)] border-r border-[var(--fd-divider)] last:border-r-0 whitespace-nowrap',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </th>
  );
}

export function TableCell({ children, className = '', ...props }) {
  return (
    <td
      className={[
        'px-3 py-2 text-sm text-[var(--fd-text-primary)] border-r border-[var(--fd-divider)] last:border-r-0 whitespace-nowrap',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </td>
  );
}
