import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Card, ErrorState, Spinner } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';
import { getApiErrorMessage } from '../../services/api.js';
import * as workspaceService from '../../services/workspace.service.js';

export default function AcceptInvitePage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { isAuthenticated, loading: authLoading, user, markOnboarded } = useAuth();
  const { refreshWorkspaces } = useWorkspace();
  const navigate = useNavigate();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const currentPath = `/invitations/accept?token=${encodeURIComponent(token)}`;

  async function handleAccept() {
    setError('');
    setSubmitting(true);
    try {
      const workspace = await workspaceService.acceptInvitation(token);
      markOnboarded();
      await refreshWorkspaces(workspace.id);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to accept invitation'));
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[var(--fd-bg)] flex items-center justify-center">
        <Spinner label="Checking session..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--fd-bg)] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card
          title="Workspace Invitation"
          subtitle="Join a FlowDesk workspace using your invitation."
        >
          {!token ? (
            <ErrorState
              title="Missing invitation token"
              message="Please open the full invitation link provided by your workspace administrator."
            />
          ) : !isAuthenticated ? (
            <div className="space-y-3">
              <p className="text-xs text-[var(--fd-text-secondary)]">
                Sign in or create an account with the invited email address to accept this invitation.
              </p>
              <div className="flex items-center gap-2">
                <Link to={`/login?redirect=${encodeURIComponent(currentPath)}`} className="flex-1">
                  <Button variant="primary" className="w-full">
                    Sign in
                  </Button>
                </Link>
                <Link to={`/register?redirect=${encodeURIComponent(currentPath)}`} className="flex-1">
                  <Button variant="secondary" className="w-full">
                    Create account
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[var(--fd-text-secondary)]">
                Signed in as <span className="font-semibold text-[var(--fd-text-primary)]">{user.email}</span>.
              </p>
              {error && <ErrorState title="Invitation failed" message={error} />}
              <Button
                variant="primary"
                loading={submitting}
                onClick={handleAccept}
                className="w-full"
              >
                Accept Invitation
              </Button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
