import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AppShell, PageContainer } from './components/layout/index.js';
import { Card, EmptyState, ErrorState, Spinner } from './components/ui/index.js';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';
import AcceptInvitePage from './pages/auth/AcceptInvitePage.jsx';
import InvitationsPage from './pages/InvitationsPage.jsx';
import OnboardingWorkspacePage from './pages/OnboardingWorkspacePage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ProjectsPage from './pages/ProjectsPage.jsx';
import ProjectDetailPage from './pages/ProjectDetailPage.jsx';
import TaskDetailPage from './pages/TaskDetailPage.jsx';
import MyTasksPage from './pages/MyTasksPage.jsx';
import TeamPage from './pages/TeamPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import LandingPage from './pages/public/LandingPage.jsx';
import FeaturesPage from './pages/public/FeaturesPage.jsx';
import SolutionsPage from './pages/public/SolutionsPage.jsx';
import PricingPage from './pages/public/PricingPage.jsx';
import AboutPage from './pages/public/AboutPage.jsx';

function ShellPlaceholder({ title, description }) {
  const { activeWorkspace } = useWorkspace();

  return (
    <PageContainer
      breadcrumbs={[activeWorkspace?.name || 'Workspace', title]}
      title={title}
      description={description}
    >
      <Card>
        <p className="text-xs text-[var(--fd-text-secondary)]">
          {title} view placeholder for {activeWorkspace?.name}. Feature implementation will be added in upcoming blocks.
        </p>
      </Card>
    </PageContainer>
  );
}

function NotFoundFallback() {
  const navigate = useNavigate();

  return (
    <PageContainer title="Page Not Found">
      <EmptyState
        title="Route not found"
        description="The page you requested does not exist."
        actionLabel="Go to Dashboard"
        onAction={() => navigate('/dashboard')}
      />
    </PageContainer>
  );
}

function RequireAuth({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--fd-bg)] flex items-center justify-center">
        <Spinner label="Loading session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    const redirect = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(redirect)}`} replace />;
  }

  return children;
}

function RequireWorkspace({ children }) {
  const { user } = useAuth();
  const { workspaces, loading, error, refreshWorkspaces } = useWorkspace();

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--fd-bg)] flex items-center justify-center">
        <Spinner label="Loading workspaces..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--fd-bg)] flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <ErrorState message={error} onRetry={() => refreshWorkspaces()} />
        </div>
      </div>
    );
  }

  if (workspaces.length === 0) {
    if (!user?.isOnboarded) {
      return <Navigate to="/onboarding/workspace" replace />;
    }

    return (
      <div className="min-h-screen bg-[var(--fd-bg)] flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <EmptyState
            title="No active workspaces"
            description="You no longer belong to an active workspace. Ask a workspace admin for an invitation or refresh to check again."
            actionLabel="Refresh Workspaces"
            onAction={() => refreshWorkspaces()}
          />
        </div>
      </div>
    );
  }

  return children;
}

function InvitationsRoute() {
  const { workspaces, loading } = useWorkspace();
  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--fd-bg)] flex items-center justify-center">
        <Spinner label="Loading..." />
      </div>
    );
  }
  if (workspaces.length > 0) {
    return (
      <AppShell>
        <InvitationsPage />
      </AppShell>
    );
  }
  return <InvitationsPage />;
}

function AppRoutes() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />}
      />
      <Route
        path="/register"
        element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <RegisterPage />}
      />
      <Route path="/invitations/accept" element={<AcceptInvitePage />} />
      <Route
        path="/invitations"
        element={
          <RequireAuth>
            <InvitationsRoute />
          </RequireAuth>
        }
      />

      <Route
        path="/onboarding/workspace"
        element={
          <RequireAuth>
            <OnboardingWorkspacePage />
          </RequireAuth>
        }
      />

      <Route path="/" element={<LandingPage />} />
      <Route path="/features" element={<FeaturesPage />} />
      <Route path="/solutions" element={<SolutionsPage />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/about" element={<AboutPage />} />

      <Route
        element={
          <RequireAuth>
            <RequireWorkspace>
              <AppShell />
            </RequireWorkspace>
          </RequireAuth>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/tasks" element={<MyTasksPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route
          path="/projects/:projectId"
          element={<Navigate to="board" replace />}
        />
        <Route path="/projects/:projectId/tasks/:taskId" element={<TaskDetailPage />} />
        <Route path="/projects/:projectId/:view" element={<ProjectDetailPage />} />
        <Route path="/team" element={<TeamPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundFallback />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <WorkspaceProvider>
        <SocketProvider>
          <AppRoutes />
        </SocketProvider>
      </WorkspaceProvider>
    </AuthProvider>
  );
}
