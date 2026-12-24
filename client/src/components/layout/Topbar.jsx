import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  CheckSquare,
  Compass,
  FolderKanban,
  FolderPlus,
  HelpCircle,
  LogOut,
  Menu,
  PanelLeft,
  Plus,
  Search,
  Settings,
  Users,
} from 'lucide-react';
import { Avatar, Badge, Button, Dropdown, Input, Spinner } from '../ui/index.js';
import { QuickCreateProjectModal, QuickCreateTaskModal } from '../../features/tasks/index.js';
import { useSocket } from '../../context/SocketContext.jsx';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';
import * as analyticsService from '../../services/analytics.service.js';
import * as collaborationService from '../../services/collaboration.service.js';

/**
 * Compact 48px Jira-inspired top navigation bar with sidebar toggle,
 * breadcrumb context, global search, + Create menu, notifications, and profile.
 */
export default function Topbar({
  sidebarCollapsed,
  onToggleDesktopSidebar,
  onOpenMobileSidebar,
  workspaceName,
  pageTitle,
  searchQuery,
  onSearchChange,
  user,
  workspaceRole,
  onNavigateSettings,
  onOpenTutorial,
  onLogout,
}) {
  const userName = user?.name || 'User';
  const navigate = useNavigate();
  const { socket, connected } = useSocket();
  const { activeWorkspace } = useWorkspace();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState('');

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === 'Escape') setSearchOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    const q = (searchQuery || '').trim();
    if (!q || !activeWorkspace?.id) {
      setSearchResults(null);
      setSearchLoading(false);
      setSearchError('');
      return;
    }

    setSearchLoading(true);
    setSearchError('');
    const timer = setTimeout(async () => {
      try {
        const data = await analyticsService.globalSearch(activeWorkspace.id, { q, limit: 6 });
        setSearchResults(data.results);
      } catch {
        setSearchError('Search failed');
      } finally {
        setSearchLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, activeWorkspace?.id]);

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true);
    setNotifError('');
    try {
      const data = await collaborationService.listNotifications({
        limit: 20,
      });
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      setNotifError('Unable to load notifications');
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, connected]);

  useEffect(() => {
    if (!socket) return;

    function handleNew({ notification }) {
      setNotifications((prev) => [notification, ...prev].slice(0, 20));
      setUnreadCount((c) => c + 1);
    }

    function handleRead({ notificationId }) {
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === notificationId ? { ...n, isRead: true, readAt: new Date().toISOString() } : n
        )
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }

    function handleAllRead() {
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true, readAt: n.readAt || new Date().toISOString() }))
      );
      setUnreadCount(0);
    }

    socket.on('notification:new', handleNew);
    socket.on('notification:read', handleRead);
    socket.on('notifications:all_read', handleAllRead);

    return () => {
      socket.off('notification:new', handleNew);
      socket.off('notification:read', handleRead);
      socket.off('notifications:all_read', handleAllRead);
    };
  }, [socket]);

  async function handleNotificationClick(n, close) {
    if (!n.isRead) {
      try {
        await collaborationService.markNotificationRead(n.id);
      } catch {
        // Ignore
      }
    }
    close();
    if (n.type === 'workspace_invitation' || n.entityType === 'invitation') {
      navigate('/invitations');
      return;
    }
    if (n.taskId && n.projectId) {
      navigate(`/projects/${n.projectId}/tasks/${n.taskId}`);
      return;
    }
    if (n.projectId) {
      navigate(`/projects/${n.projectId}/board`);
    }
  }

  async function handleMarkAllRead() {
    try {
      await collaborationService.markAllNotificationsRead(activeWorkspace?.id || null);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  }
  return (
    <header className="h-[var(--fd-topbar-height)] shrink-0 bg-[var(--fd-surface)] border-b border-[var(--fd-border)] px-3 md:px-4 flex items-center justify-between gap-3 z-[var(--fd-z-sticky)]">
      {/* Left: Sidebar Toggle & Context Breadcrumb */}
      <div className="flex items-center gap-2 min-w-0">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation menu"
          className="md:hidden"
        >
          <Menu className="h-4 w-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onToggleDesktopSidebar}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden md:inline-flex"
        >
          <PanelLeft className="h-4 w-4" />
        </Button>

        <div className="hidden sm:flex items-center gap-1.5 text-xs text-[var(--fd-text-secondary)] min-w-0">
          <span className="truncate max-w-[140px]">{workspaceName}</span>
          <span className="text-[var(--fd-text-muted)]">/</span>
          <span className="font-semibold text-[var(--fd-text-primary)] truncate">
            {pageTitle}
          </span>
        </div>
      </div>

      {/* Center: Global Search + Primary Create Button */}
      <div className="flex items-center gap-2 flex-1 max-w-xl justify-center">
        <div ref={searchBoxRef} data-tour="global-search" className="relative flex-1 min-w-0">
          <Input
            id="global-search"
            type="search"
            icon={Search}
            value={searchQuery}
            onFocus={() => {
              if (searchQuery.trim()) setSearchOpen(true);
            }}
            onChange={(e) => {
              onSearchChange(e.target.value);
              setSearchOpen(Boolean(e.target.value.trim()));
            }}
            placeholder="Search projects, tasks, or members..."
            aria-label="Search FlowDesk"
            className="w-full"
          />

          {searchOpen && searchQuery.trim() && (
            <div className="absolute left-0 right-0 mt-1.5 bg-[var(--fd-surface)] border border-[var(--fd-border)] rounded-[var(--fd-radius-lg)] shadow-[var(--fd-shadow-popover)] z-[var(--fd-z-dropdown)] p-2 max-h-80 overflow-y-auto">
              {searchLoading ? (
                <Spinner label="Searching..." className="py-4" />
              ) : searchError ? (
                <p className="text-xs text-[var(--fd-text-secondary)] py-3 text-center">
                  {searchError}
                </p>
              ) : !searchResults ||
                (searchResults.projects.length === 0 &&
                  searchResults.tasks.length === 0 &&
                  searchResults.members.length === 0) ? (
                <p className="text-xs text-[var(--fd-text-muted)] py-3 text-center">
                  No matching results in {workspaceName}.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {searchResults.projects.length > 0 && (
                    <div>
                      <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--fd-text-muted)]">
                        Projects
                      </div>
                      {searchResults.projects.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(`/projects/${p.projectId}/board`);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--fd-radius-sm)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer text-left text-xs"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <FolderKanban className="h-3.5 w-3.5 text-[var(--fd-blue)] shrink-0" />
                            <span className="font-mono text-[var(--fd-blue)]">{p.key}</span>
                            <span className="truncate font-medium">{p.title}</span>
                          </span>
                          <Badge variant="neutral">{p.status}</Badge>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.tasks.length > 0 && (
                    <div>
                      <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--fd-text-muted)]">
                        Tasks
                      </div>
                      {searchResults.tasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(`/projects/${t.projectId}/tasks/${t.id}`);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--fd-radius-sm)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer text-left text-xs"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <CheckSquare className="h-3.5 w-3.5 text-[var(--fd-blue)] shrink-0" />
                            <span className="font-mono text-[var(--fd-blue)]">{t.key}</span>
                            <span className="truncate font-medium">{t.title}</span>
                          </span>
                          <Badge variant="neutral">{t.status}</Badge>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.members.length > 0 && (
                    <div>
                      <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--fd-text-muted)]">
                        Members
                      </div>
                      {searchResults.members.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate('/team');
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--fd-radius-sm)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer text-left text-xs"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Users className="h-3.5 w-3.5 text-[var(--fd-text-secondary)] shrink-0" />
                            <span className="truncate font-medium">{m.title}</span>
                            <span className="text-[var(--fd-text-muted)] truncate">{m.email}</span>
                          </span>
                          <Badge variant="neutral">{m.role}</Badge>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <Dropdown
          align="right"
          menuClassName="w-48"
          trigger={
            <Button variant="primary" size="md" data-tour="create-button">
              <Plus className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Create</span>
            </Button>
          }
        >
          {({ close }) => (
            <div className="py-1">
              <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--fd-text-muted)]">
                Quick Create
              </div>
              <button
                type="button"
                onClick={() => {
                  close();
                  setCreateTaskOpen(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer text-left"
              >
                <CheckSquare className="h-3.5 w-3.5 text-[var(--fd-blue)]" />
                <span>Create Task</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  close();
                  setCreateProjectOpen(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer text-left"
              >
                <FolderPlus className="h-3.5 w-3.5 text-[var(--fd-blue)]" />
                <span>Create Project</span>
              </button>
            </div>
          )}
        </Dropdown>
      </div>

      {/* Right: Tour, Notifications, Help, User Profile */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          data-tour="tour-trigger"
          onClick={onOpenTutorial}
          title="Open interactive product tour"
          aria-label="Open product tour"
          className="group relative inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-[var(--fd-radius-md)] bg-[var(--fd-blue-tint-sm)] border border-[var(--fd-blue)]/40 text-[var(--fd-blue)] hover:bg-[var(--fd-blue)] hover:text-white hover:border-[var(--fd-blue)] text-xs font-semibold transition-colors cursor-pointer shrink-0"
        >
          <Compass className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">Tour</span>
          {!user?.tutorialDismissed && (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-[var(--fd-blue)] group-hover:bg-white border border-white"
            />
          )}
        </button>

        <Dropdown
          align="right"
          menuClassName="w-80"
          trigger={
            <Button
              variant="ghost"
              size="icon-sm"
              data-tour="notifications-button"
              aria-label="Notifications"
              title="Notifications"
              className="relative"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--fd-blue)] text-white text-[10px] font-semibold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Button>
          }
        >
          {({ close }) => (
            <div className="p-3">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--fd-divider)]">
                <span className="text-xs font-semibold text-[var(--fd-text-primary)]">
                  Notifications ({unreadCount} unread)
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fd-blue)] hover:underline cursor-pointer"
                  >
                    <CheckCheck className="h-3 w-3" />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>

              {notifLoading ? (
                <Spinner label="Loading..." className="py-4" />
              ) : notifError ? (
                <p className="text-xs text-[var(--fd-text-secondary)] py-4 text-center">
                  {notifError}
                </p>
              ) : notifications.length === 0 ? (
                <p className="text-xs text-[var(--fd-text-secondary)] py-4 text-center">
                  You are all caught up.
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto divide-y divide-[var(--fd-divider)] mt-1">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleNotificationClick(n, close)}
                      className={[
                        'w-full text-left py-2 px-1.5 rounded-[var(--fd-radius-sm)] transition-colors cursor-pointer block',
                        n.isRead
                          ? 'hover:bg-[var(--fd-blue-tint-sm)]'
                          : 'bg-[var(--fd-blue-tint-sm)] hover:bg-[var(--fd-blue-tint-md)]',
                      ].join(' ')}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--fd-text-primary)] truncate">
                          {n.title}
                        </span>
                        {!n.isRead && (
                          <span className="h-2 w-2 rounded-full bg-[var(--fd-blue)] shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--fd-text-secondary)] mt-0.5 line-clamp-2">
                        {n.message}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </Dropdown>

        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Help"
          title="Help"
          className="hidden sm:inline-flex"
        >
          <HelpCircle className="h-4 w-4" />
        </Button>

        <Dropdown
          align="right"
          menuClassName="w-52"
          trigger={
            <button
              type="button"
              aria-label="User profile menu"
              className="ml-1 rounded-full p-0.5 hover:bg-[var(--fd-blue-tint-sm)] transition-colors cursor-pointer"
            >
              <Avatar name={userName} size="sm" />
            </button>
          }
        >
          {({ close }) => (
            <div className="py-1">
              <div className="px-3 py-2 border-b border-[var(--fd-divider)]">
                <p className="text-xs font-semibold text-[var(--fd-text-primary)]">
                  {userName}
                </p>
                <p className="text-[11px] text-[var(--fd-text-muted)] truncate">
                  {user?.email || workspaceRole || 'Member'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  close();
                  navigate('/invitations');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer text-left"
              >
                <Users className="h-3.5 w-3.5 text-[var(--fd-text-secondary)]" />
                <span>Pending Invitations</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  close();
                  onNavigateSettings?.();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer text-left"
              >
                <Settings className="h-3.5 w-3.5 text-[var(--fd-text-secondary)]" />
                <span>Workspace Settings</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  close();
                  onLogout?.();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--fd-text-primary)] hover:bg-[var(--fd-blue-tint-sm)] cursor-pointer text-left"
              >
                <LogOut className="h-3.5 w-3.5 text-[var(--fd-text-secondary)]" />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </Dropdown>
      </div>

      <QuickCreateTaskModal
        open={createTaskOpen}
        onClose={() => setCreateTaskOpen(false)}
      />
      <QuickCreateProjectModal
        open={createProjectOpen}
        onClose={() => setCreateProjectOpen(false)}
      />
    </header>
  );
}
