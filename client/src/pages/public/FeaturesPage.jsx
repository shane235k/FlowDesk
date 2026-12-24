import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Calendar,
  FolderKanban,
  GanttChart,
  Kanban,
  List,
  Lock,
  MessageSquare,
  Paperclip,
  Search,
} from 'lucide-react';
import { Badge, Button, Card } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PublicLayout from './PublicLayout.jsx';

const FEATURE_SECTIONS = [
  {
    icon: Kanban,
    title: 'Four Synchronized Task Views',
    description:
      'View and update the exact same underlying tasks across Kanban Board, structured List table, Month Calendar, and Timeline/Gantt views.',
  },
  {
    icon: Lock,
    title: 'Workspace & Project RBAC',
    description:
      'Separate workspace roles (Owner, Admin, Member) from project-level management authority so teams stay isolated and secure.',
  },
  {
    icon: MessageSquare,
    title: 'Comments, Mentions & Activity',
    description:
      'Collaborate directly inside every task detail page with @mentions, moderated comments, checklists, and full audit history.',
  },
  {
    icon: Paperclip,
    title: 'Protected File Attachments',
    description:
      'Upload and stream task attachments with server-side MIME/signature validation and strict project authorization.',
  },
  {
    icon: BarChart3,
    title: 'Live Workspace & Project Analytics',
    description:
      'Track completion percentages, overdue counts, priority breakdowns, and member workload calculated directly from real task records.',
  },
  {
    icon: Search,
    title: 'Permission-Aware Global Search',
    description:
      'Search across projects, tasks, and workspace members in milliseconds without leaking private or inaccessible projects.',
  },
];

export default function FeaturesPage() {
  const { isAuthenticated } = useAuth();

  return (
    <PublicLayout>
      <section className="pt-28 pb-14 px-4 sm:px-6 bg-[var(--fd-surface)] border-b border-[var(--fd-divider)]">
        <div className="max-w-5xl mx-auto text-center space-y-4">
          <Badge variant="blue">Features</Badge>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--fd-text-primary)]">
            Built for clarity from epic to subtask
          </h1>
          <p className="text-sm sm:text-base text-[var(--fd-text-secondary)] max-w-2xl mx-auto">
            FlowDesk brings multi-view planning, real-time notifications, and strict role-based security together in a clean, focused interface.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link to={isAuthenticated ? '/dashboard' : '/register'}>
              <Button variant="primary" size="md">
                <span>{isAuthenticated ? 'Go to Dashboard' : 'Start Free Workspace'}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/solutions">
              <Button variant="secondary" size="md">
                Explore Solutions
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-14 px-4 sm:px-6 bg-[var(--fd-bg)]">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURE_SECTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="p-6 hover:border-[var(--fd-blue)] transition-colors">
                <div className="h-10 w-10 rounded-[var(--fd-radius-lg)] bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)] flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold text-[var(--fd-text-primary)]">
                  {item.title}
                </h2>
                <p className="mt-2 text-xs text-[var(--fd-text-secondary)] leading-relaxed">
                  {item.description}
                </p>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="py-14 px-4 sm:px-6 bg-[var(--fd-surface)] border-t border-[var(--fd-divider)]">
        <div className="max-w-5xl mx-auto rounded-2xl bg-[var(--fd-blue)] text-white p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-white/90">
              <Bell className="h-4 w-4" />
              <span>Real-time Socket.IO Sync</span>
            </div>
            <h2 className="text-2xl font-bold">
              Every view stays in sync automatically
            </h2>
            <p className="text-xs sm:text-sm text-white/90">
              Move a card on the Board, adjust a due date on the Calendar, or mention a teammate — every open view updates immediately.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 text-xs"><Kanban className="h-3.5 w-3.5" /> Board</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 text-xs"><List className="h-3.5 w-3.5" /> List</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 text-xs"><Calendar className="h-3.5 w-3.5" /> Calendar</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 text-xs"><GanttChart className="h-3.5 w-3.5" /> Timeline</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 text-xs"><FolderKanban className="h-3.5 w-3.5" /> Projects</span>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
