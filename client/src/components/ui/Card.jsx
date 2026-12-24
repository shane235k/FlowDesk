/**
 * Flat white bordered card/panel inspired by Jira board cards and summary widgets.
 */
export default function Card({
  children,
  title,
  subtitle,
  action,
  padding = 'md',
  className = '',
  ...props
}) {
  const paddingClass =
    padding === 'sm' ? 'p-3' : padding === 'none' ? 'p-0' : 'p-4';

  return (
    <div
      className={[
        'bg-[var(--fd-surface)] border border-[var(--fd-border)] rounded-[var(--fd-radius-lg)]',
        paddingClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {(title || action) && (
        <div
          className={[
            'flex items-start justify-between gap-3',
            padding === 'none'
              ? 'px-4 py-3 border-b border-[var(--fd-border)]'
              : 'mb-3',
          ].join(' ')}
        >
          <div>
            {title && (
              <h3 className="text-sm font-semibold text-[var(--fd-text-primary)]">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-[var(--fd-text-secondary)] mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
