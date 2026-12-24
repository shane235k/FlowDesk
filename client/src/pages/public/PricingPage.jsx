import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { Badge, Button, Card } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PublicLayout from './PublicLayout.jsx';

const PLANS = [
  {
    name: 'Starter',
    price: '$0',
    period: 'forever',
    description: 'For individuals and small teams getting started with structured tasks.',
    highlighted: false,
    cta: 'Get Started Free',
    features: [
      'Up to 3 workspaces',
      'Board, List, Calendar & Timeline views',
      'Task comments & checklists',
      'Real-time notifications',
    ],
  },
  {
    name: 'Team',
    price: '$12',
    period: 'per member / month',
    description: 'For growing teams needing full analytics, attachments, and project isolation.',
    highlighted: true,
    cta: 'Start Free Trial',
    features: [
      'Unlimited workspaces & projects',
      'Role-based & project-level access control',
      'Workspace & project analytics',
      'Protected file attachments & audit logs',
      'Priority support',
    ],
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: 'annual billing',
    description: 'For organizations with custom compliance, onboarding, and security controls.',
    highlighted: false,
    cta: 'Contact Sales',
    features: [
      'Everything in Team',
      'Dedicated onboarding assistance',
      'Custom retention & audit exports',
      'SLA-backed uptime guarantee',
    ],
  },
];

export default function PricingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <PublicLayout>
      <section className="pt-28 pb-14 px-4 sm:px-6 bg-[var(--fd-surface)] border-b border-[var(--fd-divider)]">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <Badge variant="blue">Pricing</Badge>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--fd-text-primary)]">
            Simple, transparent pricing
          </h1>
          <p className="text-sm sm:text-base text-[var(--fd-text-secondary)] max-w-xl mx-auto">
            Start free with your team and scale as your workspaces grow.
          </p>
        </div>
      </section>

      <section className="py-14 px-4 sm:px-6 bg-[var(--fd-bg)]">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {PLANS.map((plan) => (
            <Card
              key={plan.name}
              className={[
                'p-6 flex flex-col justify-between gap-6',
                plan.highlighted ? 'border-2 border-[var(--fd-blue)] shadow-[var(--fd-shadow-popover)]' : '',
              ].join(' ')}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-[var(--fd-text-primary)]">
                    {plan.name}
                  </h2>
                  {plan.highlighted && <Badge variant="blue">Most Popular</Badge>}
                </div>

                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold text-[var(--fd-text-primary)]">
                    {plan.price}
                  </span>
                  <span className="text-xs text-[var(--fd-text-muted)]">
                    {plan.period}
                  </span>
                </div>

                <p className="text-xs text-[var(--fd-text-secondary)] leading-relaxed">
                  {plan.description}
                </p>

                <ul className="space-y-2.5 pt-2 border-t border-[var(--fd-divider)]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs text-[var(--fd-text-primary)]">
                      <Check className="h-4 w-4 text-[var(--fd-blue)] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                <Button
                  variant={plan.highlighted ? 'primary' : 'secondary'}
                  size="md"
                  className="w-full"
                >
                  <span>{isAuthenticated ? 'Open Dashboard' : plan.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
