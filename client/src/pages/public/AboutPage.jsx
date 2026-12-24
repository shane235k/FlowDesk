import { Link } from 'react-router-dom';
import { ArrowRight, Database, Lock, Zap } from 'lucide-react';
import { Badge, Button, Card } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PublicLayout from './PublicLayout.jsx';

const PILLARS = [
  {
    icon: Lock,
    title: 'Authoritative Security',
    description:
      'Every workspace boundary, project membership check, and task transition is enforced server-side with JWT session versioning.',
  },
  {
    icon: Zap,
    title: 'Real-Time First',
    description:
      'Persisted MongoDB records remain the single source of truth while Socket.IO delivers instant updates across open tabs.',
  },
  {
    icon: Database,
    title: 'Built for Consistency',
    description:
      'Single-source task records power Board, List, Calendar, Timeline, Dashboard, and Analytics without duplicate state.',
  },
];

export default function AboutPage() {
  const { isAuthenticated } = useAuth();

  return (
    <PublicLayout>
      <section className="pt-28 pb-14 px-4 sm:px-6 bg-[var(--fd-surface)] border-b border-[var(--fd-divider)]">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <Badge variant="blue">About FlowDesk</Badge>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--fd-text-primary)]">
            Focused project software without the bloat
          </h1>
          <p className="text-sm sm:text-base text-[var(--fd-text-secondary)] max-w-2xl mx-auto">
            FlowDesk is designed around one principle: teams do their best work when workspaces are fast, structured, and free of visual noise.
          </p>
        </div>
      </section>

      <section className="py-14 px-4 sm:px-6 bg-[var(--fd-bg)]">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-5">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Card key={pillar.title} className="p-6 space-y-3">
                <div className="h-10 w-10 rounded-[var(--fd-radius-lg)] bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)] flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold text-[var(--fd-text-primary)]">
                  {pillar.title}
                </h2>
                <p className="text-xs text-[var(--fd-text-secondary)] leading-relaxed">
                  {pillar.description}
                </p>
              </Card>
            );
          })}
        </div>

        <div className="max-w-5xl mx-auto mt-10 text-center">
          <Link to={isAuthenticated ? '/dashboard' : '/register'}>
            <Button variant="primary" size="lg">
              <span>{isAuthenticated ? 'Return to Dashboard' : 'Get Started with FlowDesk'}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
