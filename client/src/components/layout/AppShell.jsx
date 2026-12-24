import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';
import { ErrorState, Spinner } from '../ui/index.js';
import ProductTour from './ProductTour.jsx';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard',
  '/tasks': 'My Tasks',
  '/projects': 'Projects',
  '/team': 'Team',
  '/analytics': 'Analytics',
  '/settings': 'Settings',
  '/invitations': 'Invitations',
};

/**
 * Shared application shell wrapping authenticated workspace routes via Outlet.
 */
export default function AppShell({ children = null }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, updateTutorialState } = useAuth();
  const {
    workspaces,
    activeWorkspace,
    workspaceRole,
    switching,
    error,
    switchWorkspace,
    refreshWorkspaces,
  } = useWorkspace();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [tourForceOpen, setTourForceOpen] = useState(false);

  const pageTitle = ROUTE_TITLES[location.pathname] || 'FlowDesk';

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--fd-bg)] text-[var(--fd-text-primary)]">
      <Topbar
        sidebarCollapsed={sidebarCollapsed}
        onToggleDesktopSidebar={() => setSidebarCollapsed((prev) => !prev)}
        onOpenMobileSidebar={() => setMobileMenuOpen(true)}
        workspaceName={activeWorkspace?.name || 'Workspace'}
        pageTitle={pageTitle}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        user={user}
        workspaceRole={workspaceRole}
        onNavigateSettings={() => navigate('/settings')}
        onOpenTutorial={() => setTourForceOpen(true)}
        onLogout={handleLogout}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          collapsed={sidebarCollapsed}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          workspaces={workspaces}
          activeWorkspace={activeWorkspace}
          switchingWorkspace={switching}
          onSelectWorkspace={switchWorkspace}
          onCreateWorkspace={() => navigate('/onboarding/workspace')}
          user={user}
          workspaceRole={workspaceRole}
        />

        <main className="flex-1 min-w-0 overflow-y-auto bg-[var(--fd-bg)]">
          {error && (
            <div className="p-4">
              <ErrorState message={error} onRetry={() => refreshWorkspaces()} />
            </div>
          )}
          {switching ? (
            <Spinner label={`Switching to ${activeWorkspace?.name || 'workspace'}...`} />
          ) : (
            children || <Outlet key={activeWorkspace?.id || 'no-workspace'} />
          )}
        </main>
      </div>

      <ProductTour
        user={user}
        forceOpen={tourForceOpen}
        onClearForceOpen={() => setTourForceOpen(false)}
        onEnsureSidebarExpanded={() => setSidebarCollapsed(false)}
        onPersistTutorial={updateTutorialState}
      />
    </div>
  );
}
