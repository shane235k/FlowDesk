import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  FolderKanban,
  LayoutDashboard,
  Loader2,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { Avatar, Button, Dropdown } from '../ui/index.js';

const MAIN_NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, tourId: 'nav-dashboard' },
  { label: 'My Tasks', to: '/tasks', icon: CheckSquare, tourId: 'nav-tasks' },
  { label: 'Projects', to: '/projects', icon: FolderKanban, expandable: true, tourId: 'nav-projects' },
  { label: 'Team', to: '/team', icon: Users, tourId: 'nav-team' },
  { label: 'Analytics', to: '/analytics', icon: BarChart3, tourId: 'nav-analytics' },
];

function NavItemLink({ item, collapsed, onNavigate, trailing }) {
  const Icon = item.icon;

  return (
    <NavLink
      to={item.to}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-label={item.label}
      data-tour={item.tourId}
      className={({ isActive }) =>
        [
          'group relative flex items-center h-10 rounded-[var(--fd-radius-md)] text-[14px] font-medium transition-colors select-none shadow-none focus:outline-none',
          collapsed ? 'justify-center px-0' : 'px-3 gap-3',
          isActive
            ? 'bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)]'
            : 'text-[#101214] hover:bg-[var(--fd-blue-tint-sm)]',
        ].join(' ')
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span
              aria-hidden="true"
              className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[var(--fd-blue)]"
            />
          )}
          <Icon className="h-4 w-4 shrink-0" />
          {!collapsed && <span className="truncate flex-1">{item.label}</span>}
          {!collapsed && trailing}
        </>
      )}
    </NavLink>
  );
}

/**
 * Collapsible Jira-inspired left sidebar with desktop rail (240px / 64px)
 * and mobile overlay drawer.
 */
export default function Sidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
  workspaces = [],
  activeWorkspace,
  switchingWorkspace = false,
  onSelectWorkspace,
  onCreateWorkspace,
  user,
  workspaceRole,
}) {
  const [projectsExpanded, setProjectsExpanded] = useState(false);
  const wsName = activeWorkspace?.name || 'Workspace';
  const wsKey = wsName.slice(0, 2).toUpperCase();
  const userName = user?.name || 'User';

  const renderSidebarBody = (isCollapsed, isMobile = false) => (
    <div className="flex flex-col h-full bg-[var(--fd-surface)]">
      {/* Brand / Logo Area */}
      <div
        className={[
          'h-[var(--fd-topbar-height)] flex items-center border-b border-[var(--fd-border)] shrink-0',
          isCollapsed ? 'justify-center px-2' : 'justify-between px-3',
        ].join(' ')}
      >
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/images/logo.png"
            alt="FlowDesk logo"
            className="h-8 w-8 rounded-md object-contain shrink-0"
          />
          {!isCollapsed && (
            <span className="text-sm font-semibold tracking-tight text-[var(--fd-text-primary)] truncate">
              FlowDesk
            </span>
          )}
        </div>
        {isMobile && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onCloseMobile}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Workspace Selector */}
      <div
        data-tour="workspace-switcher"
        className="px-2.5 py-2.5 border-b border-[var(--fd-divider)]"
      >
        <Dropdown
          className="w-full"
          menuClassName="w-56"
          trigger={
            <button
              type="button"
              title={isCollapsed ? `Workspace: ${wsName}` : undefined}
              className={[
                'w-full flex items-center rounded-[var(--fd-radius-md)] border border-[var(--fd-border)] bg-[var(--fd-surface)]',
                'hover:bg-[var(--fd-blue-tint-sm)] transition-colors cursor-pointer text-left',
                isCollapsed ? 'justify-center h-9 px-0' : 'justify-between h-9 px-2.5 gap-2',
              ].join(' ')}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="h-5 w-5 rounded-[var(--fd-radius-sm)] bg-[var(--fd-blue)] text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                  {switchingWorkspace ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    wsKey
                  )}
                </span>
                {!isCollapsed && (
                  <span className="text-xs font-semibold text-[var(--fd-text-primary)] truncate">
                    {wsName}
                  </span>
                )}
              </span>
              {!isCollapsed && (
                <ChevronsUpDown className="h-3.5 w-3.5 text-[var(--fd-text-muted)] shrink-0" />
              )}
            </button>
          }
        >
          {({ close }) => (
            <div className="py-1">
              <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--fd-text-muted)]">
                Workspaces
              </div>
              {workspaces.map((ws) => {
                const isSelected = ws.id === activeWorkspace?.id;
                const key = ws.name.slice(0, 2).toUpperCase();
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      onSelectWorkspace?.(ws);
                      close();
                    }}
                    className={[
                      'w-full flex items-center justify-between px-3 py-2 text-xs transition-colors cursor-pointer text-left',
                      isSelected
                        ? 'bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)] font-semibold'
                        : 'text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)]',
                    ].join(' ')}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="h-5 w-5 rounded-[var(--fd-radius-sm)] bg-[var(--fd-blue)] text-white text-[10px] font-semibold flex items-center justify-center shrink-0">
                        {key}
                      </span>
                      <span className="truncate">{ws.name}</span>
                    </span>
                    {isSelected && <Check className="h-3.5 w-3.5 text-[var(--fd-blue)] shrink-0" />}
                  </button>
                );
              })}
              {onCreateWorkspace && (
                <>
                  <div className="my-1 border-t border-[var(--fd-divider)]" />
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      onCreateWorkspace();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[var(--fd-blue)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer text-left"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>Create Workspace</span>
                  </button>
                </>
              )}
            </div>
          )}
        </Dropdown>
      </div>

      {/* Main Navigation */}
      <nav
        aria-label="Primary navigation"
        className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5"
      >
        {MAIN_NAV_ITEMS.map((item) => {
          if (item.expandable && !isCollapsed) {
            return (
              <div key={item.to} className="space-y-1">
                <NavItemLink
                  item={item}
                  collapsed={isCollapsed}
                  onNavigate={isMobile ? onCloseMobile : undefined}
                  trailing={
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label="Toggle projects list"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setProjectsExpanded((prev) => !prev);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          setProjectsExpanded((prev) => !prev);
                        }
                      }}
                      className="p-0.5 rounded-[var(--fd-radius-sm)] hover:bg-[var(--fd-blue-tint-md)] text-[var(--fd-text-muted)]"
                    >
                      {projectsExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </span>
                  }
                />
                {projectsExpanded && (
                  <div className="pl-7 pr-2 py-1 space-y-1 border-l border-[var(--fd-divider)] ml-4">
                    <div className="text-xs text-[var(--fd-text-muted)] py-1">
                      Project links will appear here
                    </div>
                  </div>
                )}
              </div>
            );
          }

          return (
            <NavItemLink
              key={item.to}
              item={item}
              collapsed={isCollapsed}
              onNavigate={isMobile ? onCloseMobile : undefined}
            />
          );
        })}

        <div className="my-2 border-t border-[var(--fd-divider)]" />

        <NavItemLink
          item={{ label: 'Settings', to: '/settings', icon: Settings, tourId: 'nav-settings' }}
          collapsed={isCollapsed}
          onNavigate={isMobile ? onCloseMobile : undefined}
        />
      </nav>

      {/* Bottom User Profile Summary */}
      <div
        className={[
          'border-t border-[var(--fd-border)] p-2.5 shrink-0 flex items-center',
          isCollapsed ? 'justify-center' : 'gap-2.5',
        ].join(' ')}
        title={isCollapsed ? userName : undefined}
      >
        <Avatar name={userName} size="sm" />
        {!isCollapsed && (
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--fd-text-primary)] truncate">
              {userName}
            </p>
            <p className="text-[11px] text-[var(--fd-text-muted)] truncate">
              {workspaceRole || 'Member'}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Collapsible Sidebar */}
      <aside
        className={[
          'hidden md:block shrink-0 border-r border-[var(--fd-border)] bg-[var(--fd-surface)] transition-[width] duration-200 ease-in-out overflow-hidden',
          collapsed ? 'w-16' : 'w-[var(--fd-sidebar-width)]',
        ].join(' ')}
      >
        {renderSidebarBody(collapsed, false)}
      </aside>

      {/* Mobile Overlay Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-[var(--fd-z-drawer)] md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/25"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[var(--fd-sidebar-width)] max-w-[85vw] h-full border-r border-[var(--fd-border)] bg-[var(--fd-surface)] shadow-[var(--fd-shadow-modal)] z-10">
            {renderSidebarBody(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
