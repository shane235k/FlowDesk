import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  Clock,
  Eye,
  FolderKanban,
} from 'lucide-react';
import { PageContainer } from '../components/layout/index.js';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PriorityIcon,
  Spinner,
  WorkTypeIcon,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import * as analyticsService from '../services/analytics.service.js';
import { formatActivityText } from '../utils/activityUtils.js';
import { formatTaskDate, TASK_PRIORITIES } from '../utils/taskUtils.js';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const { socket, connected, joinProject, leaveProject } = useSocket();
  const timezone = user?.preferences?.timezone || 'UTC';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    setError('');
    try {
      const res = await analyticsService.getDashboard(activeWorkspace.id);
      setData(res);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard'));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const recentProjectIdsKey = (data?.recentProjects || []).map((p) => p.id).join(',');

  useEffect(() => {
    if (!socket || !connected || !activeWorkspace?.id) return;

    const projectIds = recentProjectIdsKey ? recentProjectIdsKey.split(',') : [];
    for (const pid of projectIds) {
      joinProject(activeWorkspace.id, pid);
    }

    const refresh = () => loadDashboard();
    socket.on('task:created', refresh);
    socket.on('task:updated', refresh);
    socket.on('task:deleted', refresh);
    socket.on('project:created', refresh);
    socket.on('project:updated', refresh);
    socket.on('project:deleted', refresh);
    socket.on('project:members_updated', refresh);
    socket.on('activity:created', refresh);

    return () => {
      socket.off('task:created', refresh);
      socket.off('task:updated', refresh);
      socket.off('task:deleted', refresh);
      socket.off('project:created', refresh);
      socket.off('project:updated', refresh);
      socket.off('project:deleted', refresh);
      socket.off('project:members_updated', refresh);
      socket.off('activity:created', refresh);
      for (const pid of projectIds) {
        leaveProject(pid);
      }
    };
  }, [
    socket,
    connected,
    activeWorkspace?.id,
    recentProjectIdsKey,
    joinProject,
    leaveProject,
    loadDashboard,
  ]);

  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: timezone,
  }).format(new Date());

  const summary = data?.summary || {
    totalAssigned: 0,
    inProgress: 0,
    inReview: 0,
    completed: 0,
    overdue: 0,
  };

  const metrics = [
    { label: 'Assigned Tasks', value: summary.totalAssigned, icon: CheckSquare },
    { label: 'In Progress', value: summary.inProgress, icon: Clock },
    { label: 'In Review', value: summary.inReview, icon: Eye },
    { label: 'Completed', value: summary.completed, icon: CheckCircle2 },
    { label: 'Overdue', value: summary.overdue, icon: AlertCircle },
  ];

  const totalPriorityTasks = TASK_PRIORITIES.reduce(
    (sum, p) => sum + (data?.priorityDistribution?.[p] || 0),
    0
  );

  return (
    <PageContainer
      breadcrumbs={[activeWorkspace?.name || 'Workspace', 'Dashboard']}
      title={`Welcome back, ${user?.name || 'there'}`}
      description={todayFormatted}
      actions={
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate('/tasks')}>
            My Tasks
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate('/projects')}>
            <FolderKanban className="h-3.5 w-3.5" />
            <span>Projects</span>
          </Button>
        </div>
      }
    >
      {error && <ErrorState message={error} onRetry={loadDashboard} className="mb-4" />}

      {loading && !data ? (
        <Spinner label="Loading dashboard..." />
      ) : (
        <div className="space-y-5">
          {/* KPI Summary Row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {metrics.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.label}
                  type="button"
                  onClick={() => navigate('/tasks')}
                  className="text-left cursor-pointer"
                >
                  <Card className="hover:border-[var(--fd-blue)] transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--fd-text-secondary)]">
                        {m.label}
                      </span>
                      <span className="h-7 w-7 rounded-[var(--fd-radius-md)] bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)] flex items-center justify-center shrink-0">
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="text-2xl font-semibold text-[var(--fd-text-primary)] mt-2">
                      {m.value}
                    </p>
                  </Card>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Column */}
            <div className="lg:col-span-7 space-y-4">
              {/* Overdue & Upcoming Deadlines */}
              <Card
                title="Upcoming & Overdue Deadlines"
                subtitle="Your assigned tasks ordered by due date."
                action={
                  <Link
                    to="/tasks"
                    className="text-xs font-medium text-[var(--fd-blue)] hover:underline"
                  >
                    View all
                  </Link>
                }
              >
                {(data?.overdueTasks || []).length === 0 &&
                (data?.upcomingDeadlines || []).length === 0 ? (
                  <EmptyState
                    title="No upcoming deadlines"
                    description="Assigned tasks with due dates will appear here."
                    className="border-0 py-6"
                  />
                ) : (
                  <div className="space-y-3">
                    {(data?.overdueTasks || []).length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fd-text-muted)]">
                          Overdue
                        </p>
                        {data.overdueTasks.map((t) => (
                          <Link
                            key={t.id}
                            to={`/projects/${t.projectId}/tasks/${t.id}`}
                            className="flex items-center justify-between gap-3 px-2.5 py-2 border border-[var(--fd-border-strong)] rounded-[var(--fd-radius-md)] hover:border-[var(--fd-blue)] transition-colors"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <WorkTypeIcon type={t.type} size={14} />
                              <span className="font-mono text-xs text-[var(--fd-blue)] shrink-0">
                                {t.key}
                              </span>
                              <span className="text-xs font-medium text-[var(--fd-text-primary)] truncate">
                                {t.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <PriorityIcon priority={t.priority} size={14} />
                              <Badge variant="neutral">
                                {formatTaskDate(t.dueDate, timezone)}
                              </Badge>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}

                    {(data?.upcomingDeadlines || []).length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fd-text-muted)]">
                          Upcoming
                        </p>
                        {data.upcomingDeadlines.map((t) => (
                          <Link
                            key={t.id}
                            to={`/projects/${t.projectId}/tasks/${t.id}`}
                            className="flex items-center justify-between gap-3 px-2.5 py-2 border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] hover:border-[var(--fd-blue)] transition-colors"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <WorkTypeIcon type={t.type} size={14} />
                              <span className="font-mono text-xs text-[var(--fd-blue)] shrink-0">
                                {t.key}
                              </span>
                              <span className="text-xs font-medium text-[var(--fd-text-primary)] truncate">
                                {t.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <PriorityIcon priority={t.priority} size={14} />
                              <Badge variant="blue">
                                {formatTaskDate(t.dueDate, timezone)}
                              </Badge>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Card>

              {/* Recent Projects */}
              <Card
                title="Recent Projects"
                subtitle="Active projects you have access to."
                action={
                  <Link
                    to="/projects"
                    className="text-xs font-medium text-[var(--fd-blue)] hover:underline"
                  >
                    All projects
                  </Link>
                }
              >
                {(data?.recentProjects || []).length === 0 ? (
                  <EmptyState
                    title="No active projects"
                    description="Create or join a project to see progress here."
                    className="border-0 py-6"
                  />
                ) : (
                  <div className="space-y-3">
                    {data.recentProjects.map((p) => (
                      <Link
                        key={p.id}
                        to={`/projects/${p.id}/board`}
                        className="block p-3 border border-[var(--fd-border)] rounded-[var(--fd-radius-md)] hover:border-[var(--fd-blue)] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-xs font-semibold text-[var(--fd-blue)]">
                              {p.key}
                            </span>
                            <span className="text-sm font-medium text-[var(--fd-text-primary)] truncate">
                              {p.name}
                            </span>
                          </div>
                          <span className="text-xs font-semibold text-[var(--fd-text-secondary)]">
                            {p.progress}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-[var(--fd-divider)] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[var(--fd-blue)] transition-all"
                            style={{ width: `${p.progress}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[var(--fd-text-muted)] mt-1.5">
                          <span>
                            {p.completedTasks} of {p.totalTasks} tasks completed
                          </span>
                          <span>{p.status}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            {/* Right Column */}
            <div className="lg:col-span-5 space-y-4">
              {/* Priority Distribution */}
              <Card
                title="Priority Distribution"
                subtitle="Your assigned tasks by priority level."
              >
                {totalPriorityTasks === 0 ? (
                  <p className="text-xs text-[var(--fd-text-muted)] py-4 text-center">
                    No assigned tasks yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {TASK_PRIORITIES.map((priority) => {
                      const count = data?.priorityDistribution?.[priority] || 0;
                      const pct = totalPriorityTasks
                        ? Math.round((count / totalPriorityTasks) * 100)
                        : 0;
                      return (
                        <div key={priority} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--fd-text-primary)]">
                              <PriorityIcon priority={priority} size={13} />
                              <span>{priority}</span>
                            </span>
                            <span className="text-[var(--fd-text-secondary)]">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-[var(--fd-divider)] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[var(--fd-blue)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* Recent Activity */}
              <Card
                title="Recent Activity"
                subtitle="Latest updates across your accessible projects."
              >
                {(data?.recentActivity || []).length === 0 ? (
                  <p className="text-xs text-[var(--fd-text-muted)] py-4 text-center">
                    No recent activity recorded.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--fd-divider)]">
                    {data.recentActivity.map((act) => (
                      <div key={act.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start gap-2.5">
                        <Avatar name={act.actor?.name || 'User'} size="xs" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-[var(--fd-text-primary)]">
                            {formatActivityText(act)}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[var(--fd-text-muted)]">
                            <span>{formatTaskDate(act.createdAt, timezone)}</span>
                            {act.projectId && (
                              <Link
                                to={`/projects/${act.projectId}/board`}
                                className="text-[var(--fd-blue)] hover:underline"
                              >
                                Open project
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
