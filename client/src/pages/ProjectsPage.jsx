import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Search } from 'lucide-react';
import { PageContainer } from '../components/layout/index.js';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Spinner,
} from '../components/ui/index.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { getApiErrorMessage } from '../services/api.js';
import * as projectService from '../services/project.service.js';
import { formatTaskDate } from '../utils/taskUtils.js';

const PROJECT_STATUSES = ['Planning', 'Active', 'On Hold', 'Completed', 'Archived'];

export default function ProjectsPage() {
  const { user } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const timezone = user?.preferences?.timezone || 'UTC';

  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProjects = useCallback(async () => {
    if (!activeWorkspace) return;
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;

      const projList = await projectService.listProjects(activeWorkspace.id, params);
      setProjects(projList);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load projects'));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, search, statusFilter]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    function handleProjectCreated(e) {
      const created = e.detail;
      if (!created || created.workspaceId !== activeWorkspace?.id) return;
      setProjects((prev) => {
        if (prev.some((p) => p.id === created.id)) return prev;
        return [created, ...prev];
      });
    }
    window.addEventListener('flowdesk:project-created', handleProjectCreated);
    return () => {
      window.removeEventListener('flowdesk:project-created', handleProjectCreated);
    };
  }, [activeWorkspace?.id]);

  return (
    <PageContainer
      breadcrumbs={[activeWorkspace?.name || 'Workspace', 'Projects']}
      title="Projects"
      description="Open a project to view and manage its tasks across Board, List, Calendar, and Timeline."
    >
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <Input
          id="project-search"
          type="search"
          icon={Search}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search projects..."
          className="w-full sm:w-60"
        />
        <Select
          size="sm"
          aria-label="Filter projects by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[
            { value: '', label: 'All Statuses' },
            ...PROJECT_STATUSES.map((s) => ({ value: s, label: s })),
          ]}
        />
      </div>

      {error && <ErrorState message={error} onRetry={loadProjects} className="mb-4" />}

      {loading ? (
        <Spinner label="Loading projects..." />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description="Use the + Create button in the top bar to create a project."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {projects.map((project) => (
            <Link key={project.id} to={`/projects/${project.id}/board`} className="block">
              <Card className="h-full hover:border-[var(--fd-blue)] transition-colors">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] font-semibold text-[var(--fd-blue)]">
                      {project.key}
                    </span>
                    <h3 className="text-sm font-semibold text-[var(--fd-text-primary)] truncate">
                      {project.name}
                    </h3>
                  </div>
                  <Badge variant={project.status === 'Active' ? 'blue' : 'neutral'}>
                    {project.status}
                  </Badge>
                </div>

                <p className="text-xs text-[var(--fd-text-secondary)] line-clamp-2 mb-3 min-h-[2rem]">
                  {project.description || 'No description provided.'}
                </p>

                <div className="flex items-center justify-between text-[11px] text-[var(--fd-text-muted)] pt-2 border-t border-[var(--fd-divider)]">
                  <span>{(project.memberIds || []).length} members</span>
                  <span>
                    {project.dueDate
                      ? `Due ${formatTaskDate(project.dueDate, timezone)}`
                      : 'No due date'}
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
