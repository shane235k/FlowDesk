/**
 * Horizontal Jira-inspired view tabs with a 2px bottom primary-blue active indicator.
 */
export default function Tabs({ items = [], activeKey, onChange, className = '' }) {
  return (
    <nav
      aria-label="View tabs"
      className={[
        'flex items-center gap-1 border-b border-[var(--fd-border)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {items.map((item) => {
        const isActive = item.key === activeKey;
        const Icon = item.icon;

        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange?.(item.key)}
            className={[
              'relative inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap',
              isActive
                ? 'text-[var(--fd-blue)]'
                : 'text-[var(--fd-text-secondary)] hover:text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)] rounded-t-[var(--fd-radius-md)]',
            ].join(' ')}
          >
            {Icon && <Icon className="h-4 w-4 shrink-0" />}
            <span>{item.label}</span>
            {isActive && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--fd-blue)]" />
            )}
          </button>
        );
      })}
    </nav>
  );
}
