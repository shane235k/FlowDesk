import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button, Card, Input, Spinner, Textarea } from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { getApiErrorMessage } from '../services/api.js';

export default function OnboardingWorkspacePage() {
  const { user, logout } = useAuth();
  const { workspaces, loading: workspaceLoading, createNewWorkspace } = useWorkspace();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (workspaceLoading) {
    return (
      <div className="min-h-screen bg-[var(--fd-bg)] flex items-center justify-center">
        <Spinner label="Loading workspace..." />
      </div>
    );
  }

  if (user?.isOnboarded || workspaces.length > 0) {
    return <Navigate to="/dashboard" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await createNewWorkspace({ name, description });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create workspace'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--fd-bg)] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img
              src="/images/logo.png"
              alt="FlowDesk logo"
              className="h-8 w-8 rounded-md object-contain shrink-0"
            />
            <span className="text-sm font-semibold text-[var(--fd-text-primary)]">FlowDesk</span>
          </div>
          <Button variant="ghost" size="sm" onClick={logout}>
            Sign out ({user?.name})
          </Button>
        </div>

        <Card
          title="Create your first workspace"
          subtitle="Workspaces organize your projects, team members, and tasks."
        >
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <div
                role="alert"
                className="p-2.5 text-xs font-medium text-[var(--fd-text-primary)] border border-[var(--fd-border-strong)] rounded-[var(--fd-radius-md)]"
              >
                {error}
              </div>
            )}

            <Input
              id="ws-name"
              label="Workspace name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Product Engineering"
            />

            <Textarea
              id="ws-description"
              label="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this workspace manage?"
              rows={3}
            />

            <Button type="submit" variant="primary" loading={submitting} className="w-full">
              Create Workspace
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
