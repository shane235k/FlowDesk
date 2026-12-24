import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import Button from './Button.jsx';

export function Spinner({ label = 'Loading...', className = '' }) {
  return (
    <div
      className={[
        'flex flex-col items-center justify-center gap-2 py-8 text-[var(--fd-text-secondary)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Loader2 className="h-5 w-5 animate-spin text-[var(--fd-blue)]" />
      {label && <span className="text-xs font-medium">{label}</span>}
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title = 'Nothing here yet',
  description,
  actionLabel,
  onAction,
  className = '',
}) {
  return (
    <div
      className={[
        'flex flex-col items-center justify-center text-center py-10 px-4 bg-[var(--fd-surface)] border border-[var(--fd-border)] rounded-[var(--fd-radius-lg)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="h-10 w-10 rounded-full bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)] flex items-center justify-center mb-3">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-[var(--fd-text-primary)]">{title}</h3>
      {description && (
        <p className="text-xs text-[var(--fd-text-secondary)] mt-1 max-w-sm">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'Unable to load the requested data.',
  onRetry,
  className = '',
}) {
  return (
    <div
      role="alert"
      className={[
        'flex items-start justify-between gap-4 p-4 bg-[var(--fd-surface)] border border-[var(--fd-border-strong)] rounded-[var(--fd-radius-lg)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-[var(--fd-blue)] shrink-0 mt-0.5" />
        <div>
          <h4 className="text-sm font-semibold text-[var(--fd-text-primary)]">{title}</h4>
          <p className="text-xs text-[var(--fd-text-secondary)] mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="shrink-0">
          Retry
        </Button>
      )}
    </div>
  );
}
