import { useCallback, useEffect, useState } from 'react';
import { PageContainer } from '../components/layout/index.js';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Select,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../components/ui/index.js';
import { useSocket } from '../context/SocketContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import * as analyticsService from '../services/analytics.service.js';
import * as projectService from '../services/project.service.js';
import { TASK_PRIORITIES, TASK_STATUSES } from '../utils/taskUtils.js';

function DistributionBars({ title, counts, keys, total }) {
  return (
    <Card title={title}>
      {total === 0 ? (
        <p className="text-xs text-[var(--fd-text-muted)] py-4 text-center">
          No active tasks to display.
        </p>
      ) : (
        <div className="space-y-3">
          {keys.map((k) => {
            const count = counts?.[k] || 0;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div key={k} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--fd-text-primary)]">{k}</span>
                  <span className="text-[var(--fd-text-secondary)]">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-[var(--fd-divider)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[var(--fd-blue)] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export default function AnalyticsPage() {
  const { activeWorkspace } = useWorkspace();
  const { socket, connected, joinProject, leaveProject } = useSocket();

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    setError('');
    try {
      const projList = await projectService.listProjects(activeWorkspace.id);
      setProjects(projList);

      const data = selectedProjectId
        ? await analyticsService.getProjectAnalytics(
            activeWorkspace.id,
            selectedProjectId
          )
        : await analyticsService.getWorkspaceAnalytics(activeWorkspace.id);

      setAnalytics(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load analytics'));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, selectedProjectId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const projectIdsKey = projects.map((p) => p.id).join(',');

  useEffect(() => {
    if (!socket || !connected || !activeWorkspace?.id) return;

    const projectIds = projectIdsKey ? projectIdsKey.split(',') : [];
    for (const pid of projectIds) {
      joinProject(activeWorkspace.id, pid);
    }

    const refresh = () => loadAnalytics();
    socket.on('task:created', refresh);
    socket.on('task:updated', refresh);
    socket.on('task:deleted', refresh);
    socket.on('project:created', refresh);
    socket.on('project:updated', refresh);
    socket.on('project:deleted', refresh);
    socket.on('project:members_updated', refresh);

    return () => {
      socket.off('task:created', refresh);
      socket.off('task:updated', refresh);
      socket.off('task:deleted', refresh);
      socket.off('project:created', refresh);
      socket.off('project:updated', refresh);
      socket.off('project:deleted', refresh);
      socket.off('project:members_updated', refresh);
      for (const pid of projectIds) {
        leaveProject(pid);
      }
    };
  }, [
    socket,
    connected,
    activeWorkspace?.id,
    projectIdsKey,
    joinProject,
    leaveProject,
    loadAnalytics,
  ]);

  const totalTasks = selectedProjectId
    ? analytics?.totalTasks || 0
    : analytics?.totalActiveTasks || 0;

  return (
    <PageContainer
      breadcrumbs={[activeWorkspace?.name || 'Workspace', 'Analytics']}
      title="Analytics"
      description="Live progress, task distribution, and workload metrics calculated from authoritative records."
      actions={
        <Select
          size="sm"
          aria-label="Analytics scope"
          value={selectedProjectId}
          onChange={(e) => setSelectedProjectId(e.target.value)}
          options={[
            { value: '', label: 'Workspace Overview' },
            ...projects.map((p) => ({ value: p.id, label: `${p.key} — ${p.name}` })),
          ]}
        />
      }
    >
      {error && <ErrorState message={error} onRetry={loadAnalytics} className="mb-4" />}

      {loading && !analytics ? (
        <Spinner label="Calculating analytics..." />
      ) : !analytics ? (
        <EmptyState title="No analytics available" />
      ) : (
        <div className="space-y-5">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card>
              <span className="text-xs text-[var(--fd-text-secondary)]">
                {selectedProjectId ? 'Total Tasks' : 'Active Tasks'}
              </span>
              <p className="text-2xl font-semibold text-[var(--fd-text-primary)] mt-1">
                {totalTasks}
              </p>
            </Card>
            <Card>
              <span className="text-xs text-[var(--fd-text-secondary)]">Completion Rate</span>
              <p className="text-2xl font-semibold text-[var(--fd-blue)] mt-1">
                {analytics.completionPercentage}%
              </p>
            </Card>
            <Card>
              <span className="text-xs text-[var(--fd-text-secondary)]">Overdue Tasks</span>
              <p className="text-2xl font-semibold text-[var(--fd-text-primary)] mt-1">
                {analytics.overdueTasks} ({analytics.overduePercentage}%)
              </p>
            </Card>
            <Card>
              <span className="text-xs text-[var(--fd-text-secondary)]">
                {selectedProjectId ? 'Completed Tasks' : 'Total Projects'}
              </span>
              <p className="text-2xl font-semibold text-[var(--fd-text-primary)] mt-1">
                {selectedProjectId
                  ? analytics.completedTasks
                  : analytics.totalProjects}
              </p>
            </Card>
          </div>

          {/* Status & Priority Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <DistributionBars
              title="Task Status Distribution"
              counts={analytics.tasksByStatus}
              keys={TASK_STATUSES}
              total={totalTasks}
            />
            <DistributionBars
              title="Task Priority Distribution"
              counts={analytics.tasksByPriority}
              keys={TASK_PRIORITIES}
              total={totalTasks}
            />
          </div>

          {/* Project Comparison (Workspace Scope) */}
          {!selectedProjectId && (
            <Card title="Project Progress Comparison">
              {(analytics.projectComparison || []).length === 0 ? (
                <p className="text-xs text-[var(--fd-text-muted)] py-4 text-center">
                  No active projects in scope.
                </p>
              ) : (
                <div className="space-y-3">
                  {analytics.projectComparison.map((p) => (
                    <div key={p.projectId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--fd-text-primary)]">
                          <span className="font-mono text-[var(--fd-blue)] mr-1.5">
                            {p.key}
                          </span>
                          {p.name}
                        </span>
                        <span className="text-[var(--fd-text-secondary)]">
                          {p.completedTasks}/{p.totalTasks} ({p.progress}%)
                        </span>
                      </div>
                      <div className="h-2 w-full bg-[var(--fd-divider)] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[var(--fd-blue)]"
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Member Workload */}
          <Card title="Member Workload" padding="none" className="overflow-hidden">
            {(analytics.memberWorkload || []).length === 0 ? (
              <p className="p-4 text-xs text-[var(--fd-text-muted)] text-center">
                No task assignments yet.
              </p>
            ) : (
              <Table className="border-0 rounded-none">
                <TableHead>
                  <TableRow className="hover:bg-transparent">
                    <TableHeaderCell>Member</TableHeaderCell>
                    <TableHeaderCell>Assigned Tasks</TableHeaderCell>
                    <TableHeaderCell>Completed</TableHeaderCell>
                    <TableHeaderCell>Overdue</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {analytics.memberWorkload.map((m) => (
                    <TableRow key={m.userId || 'unassigned'}>
                      <TableCell className="font-medium">{m.name}</TableCell>
                      <TableCell>{m.totalTasks}</TableCell>
                      <TableCell>
                        <Badge variant="blue">{m.completedTasks}</Badge>
                      </TableCell>
                      <TableCell>{m.overdueTasks}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </div>
      )}
    </PageContainer>
  );
}
