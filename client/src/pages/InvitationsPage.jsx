import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, FolderKanban, Mail, X } from 'lucide-react';
import { PageContainer } from '../components/layout/index.js';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Spinner,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import * as workspaceService from '../services/workspace.service.js';
import { formatTaskDate } from '../utils/taskUtils.js';

export default function InvitationsPage() {
  const { user, logout, markOnboarded } = useAuth();
  const { workspaces, activeWorkspace, refreshWorkspaces } = useWorkspace();
  const navigate = useNavigate();

  const timezone = user?.preferences?.timezone || 'UTC';
  const hasWorkspace = workspaces.length > 0;

  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionId, setActionId] = useState(null);

  const loadInvitations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await workspaceService.listMyInvitations();
      setInvitations(list);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load invitations'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvitations();
  }, [loadInvitations]);

  async function handleAccept(inv) {
    setActionId(inv.id);
    setError('');
    try {
      const workspace = await workspaceService.acceptInvitationById(inv.id);
      markOnboarded();
      await refreshWorkspaces(workspace.id);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to accept invitation'));
    } finally {
      setActionId(null);
    }
  }

  async function handleDecline(inv) {
    setActionId(inv.id);
    setError('');
    try {
      await workspaceService.declineInvitationById(inv.id);
      setInvitations((prev) => prev.filter((item) => item.id !== inv.id));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to decline invitation'));
    } finally {
      setActionId(null);
    }
  }

  const content = (
    <div className="max-w-3xl space-y-4">
      {error && <ErrorState message={error} onRetry={loadInvitations} />}

      {loading ? (
        <Spinner label="Loading pending invitations..." />
      ) : invitations.length === 0 ? (
        <EmptyState
          icon={Mail}
          title="No pending invitations"
          description="When someone invites you to collaborate in a workspace, it will appear here."
          actionLabel={hasWorkspace ? 'Back to Dashboard' : undefined}
          onAction={hasWorkspace ? () => navigate('/dashboard') : undefined}
        />
      ) : (
        <div className="space-y-3">
          {invitations.map((inv) => {
            const wsName = inv.workspace?.name || 'Workspace';
            const wsDesc = inv.workspace?.description || '';
            const inviterName =
              typeof inv.invitedBy === 'object' ? inv.invitedBy.name : 'Workspace Admin';
            const inviterEmail =
              typeof inv.invitedBy === 'object' ? inv.invitedBy.email : '';
            const inviterAvatar =
              typeof inv.invitedBy === 'object' ? inv.invitedBy.avatarUrl : '';
            const busy = actionId === inv.id;

            return (
              <Card key={inv.id} className="hover:border-[var(--fd-border-strong)] transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-[var(--fd-radius-md)] bg-[var(--fd-blue-tint-sm)] border border-[var(--fd-border)] flex items-center justify-center shrink-0">
                      <FolderKanban className="h-5 w-5 text-[var(--fd-blue)]" />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-[var(--fd-text-primary)] truncate">
                          {wsName}
                        </h3>
                        <Badge variant="blue">{inv.role}</Badge>
                      </div>

                      {wsDesc && (
                        <p className="text-xs text-[var(--fd-text-secondary)] line-clamp-2">
                          {wsDesc}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[var(--fd-text-muted)]">
                        <span className="inline-flex items-center gap-1.5">
                          <Avatar name={inviterName} src={inviterAvatar} size="xs" />
                          <span>
                            Invited by{' '}
                            <span className="font-medium text-[var(--fd-text-secondary)]">
                              {inviterName}
                            </span>
                            {inviterEmail ? ` (${inviterEmail})` : ''}
                          </span>
                        </span>
                        <span>•</span>
                        <span>Expires {formatTaskDate(inv.expiresAt, timezone)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleDecline(inv)}
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Decline</span>
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      loading={busy}
                      onClick={() => handleAccept(inv)}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Accept Invitation</span>
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );

  if (hasWorkspace) {
    return (
      <PageContainer
        breadcrumbs={[activeWorkspace?.name || 'Workspace', 'Invitations']}
        title="Pending Invitations"
        description="Review and accept workspace invitations sent to your account."
      >
        {content}
      </PageContainer>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--fd-bg)]">
      <header className="h-[var(--fd-topbar-height)] bg-[var(--fd-surface)] border-b border-[var(--fd-border)] px-4 md:px-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img
            src="/images/logo.png"
            alt="FlowDesk logo"
            className="h-8 w-8 rounded-md object-contain shrink-0"
          />
          <span className="text-sm font-semibold text-[var(--fd-text-primary)]">FlowDesk</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--fd-text-secondary)] hidden sm:inline">
            {user?.email}
          </span>
          <Button variant="ghost" size="sm" onClick={logout}>
            Sign out
          </Button>
        </div>
      </header>

      <div className="px-4 py-6 md:px-8 max-w-3xl mx-auto">
        <div className="mb-5">
          <h1 className="text-xl font-semibold text-[var(--fd-text-primary)]">
            Pending Invitations
          </h1>
          <p className="text-xs text-[var(--fd-text-secondary)] mt-0.5">
            Accept an invitation to join a workspace, or create your own.
          </p>
        </div>
        {content}
      </div>
    </div>
  );
}
