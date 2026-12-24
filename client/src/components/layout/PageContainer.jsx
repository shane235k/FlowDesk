import { Fragment } from 'react';
import { Tabs } from '../ui/index.js';

/**
 * Reusable page layout container supporting breadcrumbs, title, description,
 * page-level actions, optional Tabs bar, and scrollable main content.
 */
export default function PageContainer({
  title,
  description,
  breadcrumbs = [],
  actions,
  tabs,
  activeTab,
  onTabChange,
  children,
  className = '',
}) {
  return (
    <div
      className={['flex flex-col min-w-0 px-4 py-4 md:px-6 md:py-5', className]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Breadcrumbs */}
      {breadcrumbs.length > 0 && (
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-[var(--fd-text-secondary)] mb-1.5"
        >
          {breadcrumbs.map((crumb, idx) => (
            <Fragment key={crumb}>
              {idx > 0 && <span className="text-[var(--fd-text-muted)]">/</span>}
              <span>{crumb}</span>
            </Fragment>
          ))}
        </nav>
      )}

      {/* Header Row */}
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            {title && (
              <h1 className="text-lg font-semibold text-[var(--fd-text-primary)] tracking-tight">
                {title}
              </h1>
            )}
            {description && (
              <p className="text-xs text-[var(--fd-text-secondary)] mt-0.5">
                {description}
              </p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}

      {/* Optional View Tabs */}
      {tabs && tabs.length > 0 && (
        <Tabs
          items={tabs}
          activeKey={activeTab}
          onChange={onTabChange}
          className="mb-5"
        />
      )}

      {/* Main Content */}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
