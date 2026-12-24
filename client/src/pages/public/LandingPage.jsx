import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  FolderKanban,
  GanttChart,
  Kanban,
  List,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Avatar, Badge, Button, PriorityIcon, WorkTypeIcon } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PublicLayout from './PublicLayout.jsx';

const PREVIEW_COLUMNS = [
  {
    name: 'To Do',
    items: [
      { key: 'CORE-14', title: 'Audit workspace RBAC guards', type: 'Task', priority: 'High', assignee: 'AS' },
      { key: 'CORE-15', title: 'Mobile notification preferences', type: 'Story', priority: 'Medium', assignee: 'MK' },
    ],
  },
  {
    name: 'In Progress',
    items: [
      { key: 'CORE-11', title: 'Real-time Kanban sync engine', type: 'Epic', priority: 'Highest', assignee: 'AS' },
      { key: 'CORE-12', title: 'Task attachment streaming', type: 'Task', priority: 'High', assignee: 'JL' },
    ],
  },
  {
    name: 'In Review',
    items: [
      { key: 'CORE-09', title: 'Direct calendar picker pills', type: 'Story', priority: 'Medium', assignee: 'MK' },
    ],
  },
  {
    name: 'Done',
    items: [
      { key: 'CORE-06', title: 'Dedicated task detail page', type: 'Story', priority: 'High', assignee: 'JL' },
    ],
  },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <PublicLayout heroMode>
      {/* Hero Section with /images/hero.png blending into #FFFFFF */}
      <section className="relative overflow-hidden pt-28 pb-16 sm:pt-36 sm:pb-24">
        {/* Background Image */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: "url('/images/hero.png')" }}
        />
        {/* Smooth Top Legibility Tint + Seamless White Horizon Blend */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, rgba(24,104,219,0.28) 0%, rgba(24,104,219,0.08) 42%, rgba(255,255,255,0.72) 78%, #FFFFFF 100%)',
          }}
        />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-white text-xs font-medium mb-6">
            <span>Workspace-first Project & Task Management</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white max-w-3xl mx-auto leading-[1.12] drop-shadow-sm">
            Smarter Way to Manage Work Across Your Team.
          </h1>

          <p className="mt-5 text-sm sm:text-base text-white/95 max-w-2xl mx-auto leading-relaxed">
            Organize multi-workspace teams, plan projects with role-based control, and track
            every task across Board, List, Calendar, and Timeline views in real time.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {isAuthenticated ? (
              <>
                <Link to="/dashboard">
                  <Button variant="primary" size="lg" className="shadow-sm">
                    <span>Open Your Workspace</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/features">
                  <Button variant="secondary" size="lg">
                    Explore Features
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <Link to="/register">
                  <Button variant="primary" size="lg" className="shadow-sm">
                    <span>Get Started Free</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="secondary" size="lg">
                    Sign in
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Floating White Product Preview Card (blending over white horizon) */}
          <div className="mt-12 sm:mt-16 max-w-5xl mx-auto rounded-2xl border border-[var(--fd-border)] bg-[var(--fd-surface)] shadow-[0_20px_60px_rgba(23,43,77,0.12)] overflow-hidden text-left">
            {/* Mock App Topbar */}
            <div className="h-11 px-4 border-b border-[var(--fd-border)] bg-[var(--fd-surface)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--fd-border-strong)]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--fd-border-strong)]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--fd-border-strong)]" />
                <span className="ml-3 text-xs font-medium text-[var(--fd-text-secondary)]">
                  FlowDesk Product HQ / Core Platform Revamp
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="blue">Board</Badge>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--fd-radius-md)] bg-[var(--fd-blue)] text-white text-[11px] font-medium">
                  + Create
                </span>
              </div>
            </div>

            {/* Mock App Body */}
            <div className="grid grid-cols-1 md:grid-cols-12 bg-[var(--fd-bg)]">
              {/* Mini Sidebar */}
              <div className="hidden md:block md:col-span-3 border-r border-[var(--fd-border)] bg-[var(--fd-surface)] p-3 space-y-1.5">
                <div className="px-2.5 py-1.5 rounded-[var(--fd-radius-md)] text-xs font-medium text-[var(--fd-text-secondary)]">
                  Dashboard
                </div>
                <div className="px-2.5 py-1.5 rounded-[var(--fd-radius-md)] text-xs font-medium text-[var(--fd-text-secondary)]">
                  My Tasks
                </div>
                <div className="px-2.5 py-1.5 rounded-[var(--fd-radius-md)] bg-[var(--fd-blue-tint-sm)] text-xs font-medium text-[var(--fd-blue)] border-l-2 border-[var(--fd-blue)]">
                  Projects
                </div>
                <div className="px-2.5 py-1.5 rounded-[var(--fd-radius-md)] text-xs font-medium text-[var(--fd-text-secondary)]">
                  Team
                </div>
                <div className="px-2.5 py-1.5 rounded-[var(--fd-radius-md)] text-xs font-medium text-[var(--fd-text-secondary)]">
                  Analytics
                </div>
              </div>

              {/* Mini Kanban Board */}
              <div className="md:col-span-9 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {PREVIEW_COLUMNS.map((col) => (
                  <div
                    key={col.name}
                    className="rounded-[var(--fd-radius-lg)] bg-[var(--fd-surface-muted)] border border-[var(--fd-divider)] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--fd-text-secondary)] uppercase tracking-wider px-1">
                      <span>{col.name}</span>
                      <span>{col.items.length}</span>
                    </div>
                    {col.items.map((item) => (
                      <div
                        key={item.key}
                        className="p-2.5 rounded-[var(--fd-radius-md)] bg-[var(--fd-surface)] border border-[var(--fd-border)] space-y-2"
                      >
                        <p className="text-xs font-medium text-[var(--fd-text-primary)] leading-snug">
                          {item.title}
                        </p>
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--fd-blue)]">
                            <WorkTypeIcon type={item.type} size={13} />
                            <span>{item.key}</span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <PriorityIcon priority={item.priority} size={13} />
                            <Avatar name={item.assignee} size="xs" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trusted Strip */}
      <section className="py-10 px-4 sm:px-6 bg-[var(--fd-surface)]">
        <div className="max-w-5xl mx-auto text-center space-y-5">
          <p className="text-xs font-medium text-[var(--fd-text-muted)] uppercase tracking-wider">
            Built for ambitious product, engineering, and operations teams
          </p>
          <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-12 text-sm font-semibold text-[var(--fd-text-muted)]">
            <span className="inline-flex items-center gap-2"><FolderKanban className="h-4 w-4 text-[var(--fd-blue)]" /> Engineering</span>
            <span className="inline-flex items-center gap-2"><Kanban className="h-4 w-4 text-[var(--fd-blue)]" /> Product Ops</span>
            <span className="inline-flex items-center gap-2"><Users className="h-4 w-4 text-[var(--fd-blue)]" /> Design Teams</span>
            <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[var(--fd-blue)]" /> Agencies</span>
          </div>
        </div>
      </section>

      {/* Features Bento Grid (matching reference 3-card layout) */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 bg-[var(--fd-surface)]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <Badge variant="blue" className="mb-3">Features</Badge>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-[var(--fd-text-primary)]">
              Powerful features built for modern teams
            </h2>
            <p className="mt-3 text-sm text-[var(--fd-text-secondary)]">
              Everything your workspace needs to plan projects, assign ownership, and track delivery without clutter.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Card 1: White */}
            <div className="rounded-2xl border border-[var(--fd-border)] bg-[var(--fd-surface-muted)] p-6 flex flex-col justify-between gap-6">
              <div>
                <h3 className="text-base font-semibold text-[var(--fd-text-primary)]">
                  Multi-Workspace Isolation
                </h3>
                <p className="mt-1.5 text-xs text-[var(--fd-text-secondary)] leading-relaxed">
                  Belong to multiple workspaces with distinct roles (Owner, Admin, Member) and project-level access boundaries.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--fd-border)] bg-[var(--fd-surface)] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--fd-text-primary)]">Product HQ</span>
                  <Badge variant="blue">Owner</Badge>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--fd-text-primary)]">Mobile Ops</span>
                  <Badge variant="neutral">Member</Badge>
                </div>
              </div>
            </div>

            {/* Card 2: Featured Primary Blue (#1868DB) matching reference center card */}
            <div className="rounded-2xl bg-[var(--fd-blue)] p-6 text-white flex flex-col justify-between gap-6">
              <div>
                <h3 className="text-base font-semibold text-white">
                  4 Synchronized Task Views
                </h3>
                <p className="mt-1.5 text-xs text-white/90 leading-relaxed">
                  Switch seamlessly between Kanban Board, List, Calendar, and Timeline — all backed by a single source of truth.
                </p>
              </div>
              <div className="rounded-xl bg-[var(--fd-surface)] text-[var(--fd-text-primary)] p-4 space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--fd-blue)] font-semibold">
                    <WorkTypeIcon type="Epic" size={14} />
                    <span>CORE-11</span>
                  </span>
                  <Badge variant="blue">In Progress</Badge>
                </div>
                <p className="text-sm font-semibold">Release v2.0 Workspace Engine</p>
                <div className="flex items-center gap-3 text-[11px] text-[var(--fd-text-muted)] pt-1 border-t border-[var(--fd-divider)]">
                  <span className="inline-flex items-center gap-1"><Kanban className="h-3 w-3" /> Board</span>
                  <span className="inline-flex items-center gap-1"><List className="h-3 w-3" /> List</span>
                  <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" /> Calendar</span>
                  <span className="inline-flex items-center gap-1"><GanttChart className="h-3 w-3" /> Timeline</span>
                </div>
              </div>
            </div>

            {/* Card 3: White */}
            <div className="rounded-2xl border border-[var(--fd-border)] bg-[var(--fd-surface-muted)] p-6 flex flex-col justify-between gap-6">
              <div>
                <h3 className="text-base font-semibold text-[var(--fd-text-primary)]">
                  Real-Time Collaboration
                </h3>
                <p className="mt-1.5 text-xs text-[var(--fd-text-secondary)] leading-relaxed">
                  Comment with @mentions, attach files securely, and receive live Socket.IO notifications the moment work moves.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--fd-border)] bg-[var(--fd-surface)] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs">
                  <MessageSquare className="h-3.5 w-3.5 text-[var(--fd-blue)] shrink-0" />
                  <span className="font-medium text-[var(--fd-text-primary)] truncate">
                    @alex mentioned you on CORE-12
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--fd-text-secondary)]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--fd-blue)] shrink-0" />
                  <span>Checklist 3/3 completed</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10 text-center">
            <Link to="/features">
              <Button variant="secondary" size="md">
                <span>See all features</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="py-16 px-4 sm:px-6 bg-[var(--fd-bg)] border-t border-[var(--fd-divider)]">
        <div className="max-w-4xl mx-auto rounded-2xl border border-[var(--fd-border)] bg-[var(--fd-surface)] p-8 sm:p-10 text-center space-y-4">
          <h2 className="text-2xl sm:text-3xl font-bold text-[var(--fd-text-primary)]">
            Ready to organize your next project?
          </h2>
          <p className="text-sm text-[var(--fd-text-secondary)] max-w-xl mx-auto">
            Create your workspace in seconds and invite your team with granular role-based permissions.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button variant="primary" size="lg">
                  <span>Go to Dashboard</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/register">
                  <Button variant="primary" size="lg">
                    <span>Create Free Account</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/pricing">
                  <Button variant="secondary" size="lg">
                    View Pricing
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
