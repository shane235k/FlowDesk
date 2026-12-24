import { Link } from 'react-router-dom';
import { ArrowRight, Check, Code2, Layers, Briefcase, Compass } from 'lucide-react';
import { Badge, Button, Card } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PublicLayout from './PublicLayout.jsx';

const SOLUTIONS = [
  {
    icon: Code2,
    team: 'Engineering Teams',
    headline: 'Ship sprints with structured Epics, Stories, and Bugs',
    points: [
      'Auto-incremented project task keys (e.g. CORE-14)',
      '5-level Jira priority scale from Lowest to Highest',
      'Protected status transitions so Done is manager-verified',
    ],
  },
  {
    icon: Compass,
    team: 'Product Managers',
    headline: 'Track delivery across timelines and team workload',
    points: [
      'Timeline and Calendar views for deadline visibility',
      'Live completion progress calculated from real task records',
      'Project-level membership isolation across sensitive initiatives',
    ],
  },
  {
    icon: Layers,
    team: 'Design & Creative Ops',
    headline: 'Centralize feedback, checklists, and asset uploads',
    points: [
      'Dedicated Task Detail workspace with inline editing',
      'Secure file attachments with authorized downloads',
      'Instant @mention notifications when reviews are ready',
    ],
  },
  {
    icon: Briefcase,
    team: 'Agencies & Studios',
    headline: 'Separate client initiatives into dedicated workspaces',
    points: [
      'Switch between multiple workspaces from a single account',
      'Invite collaborators by search or email with expiring tokens',
      'Role-based boundaries for Owners, Admins, and Members',
    ],
  },
];

export default function SolutionsPage() {
  const { isAuthenticated } = useAuth();

  return (
    <PublicLayout>
      <section className="pt-28 pb-14 px-4 sm:px-6 bg-[var(--fd-surface)] border-b border-[var(--fd-divider)]">
        <div className="max-w-5xl mx-auto text-center space-y-4">
          <Badge variant="blue">Solutions</Badge>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--fd-text-primary)]">
            Tailored workflows for every team
          </h1>
          <p className="text-sm sm:text-base text-[var(--fd-text-secondary)] max-w-2xl mx-auto">
            Whether you are coordinating a software release or managing multi-client deliverables, FlowDesk adapts to your team structure.
          </p>
        </div>
      </section>

      <section className="py-14 px-4 sm:px-6 bg-[var(--fd-bg)]">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
          {SOLUTIONS.map((sol) => {
            const Icon = sol.icon;
            return (
              <Card key={sol.team} className="p-6 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--fd-blue)]">
                    <Icon className="h-4 w-4" />
                    <span>{sol.team}</span>
                  </div>
                  <h2 className="text-lg font-semibold text-[var(--fd-text-primary)]">
                    {sol.headline}
                  </h2>
                  <ul className="space-y-2 pt-1">
                    {sol.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2 text-xs text-[var(--fd-text-secondary)]">
                        <Check className="h-4 w-4 text-[var(--fd-blue)] shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-[var(--fd-divider)]">
                  <Link
                    to={isAuthenticated ? '/dashboard' : '/register'}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--fd-blue)] hover:underline"
                  >
                    <span>{isAuthenticated ? 'Open in Workspace' : 'Try this workflow'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>

        <div className="max-w-6xl mx-auto mt-10 text-center">
          <Link to={isAuthenticated ? '/dashboard' : '/register'}>
            <Button variant="primary" size="lg">
              <span>{isAuthenticated ? 'Go to Dashboard' : 'Create Free Account'}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
