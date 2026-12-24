import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Compass, X } from 'lucide-react';
import { Button } from '../ui/index.js';

const TOUR_STEPS = [
  {
    id: 'workspace-switcher',
    route: '/dashboard',
    target: '[data-tour="workspace-switcher"]',
    placement: 'right',
    title: 'Switch Workspaces',
    description:
      'Use the workspace selector to jump between isolated teams or create a brand-new workspace anytime.',
  },
  {
    id: 'global-search',
    route: '/dashboard',
    target: '[data-tour="global-search"]',
    placement: 'bottom',
    title: 'Global Search',
    description:
      'Quickly search across accessible projects, tasks, and workspace members from any page.',
  },
  {
    id: 'create-button',
    route: '/dashboard',
    target: '[data-tour="create-button"]',
    placement: 'bottom',
    title: 'Central Quick Create',
    description:
      'Create Epics, Stories, Bugs, Tasks, or new Projects from one sleek button right in the top bar.',
  },
  {
    id: 'notifications',
    route: '/dashboard',
    target: '[data-tour="notifications-button"]',
    placement: 'bottom',
    title: 'Real-Time Notifications',
    description:
      'Track task assignments, @mentions, overdue reminders, and workspace invitations live — click any alert to jump straight there.',
  },
  {
    id: 'nav-dashboard',
    route: '/dashboard',
    target: '[data-tour="nav-dashboard"]',
    placement: 'right',
    title: 'Dashboard Overview',
    description:
      'Your command center showing assigned task metrics, upcoming deadlines, overdue alerts, recent projects, and activity.',
  },
  {
    id: 'nav-tasks',
    route: '/tasks',
    target: '[data-tour="nav-tasks"]',
    placement: 'right',
    title: 'My Tasks',
    description:
      'We navigated you to My Tasks — every task assigned to you across accessible projects in synchronized Board and List views.',
  },
  {
    id: 'nav-projects',
    route: '/projects',
    target: '[data-tour="nav-projects"]',
    placement: 'right',
    title: 'Projects & 4 Views',
    description:
      'Browse your workspace projects here. Open any project to manage work across Board, List, Calendar, Timeline, and Members.',
  },
  {
    id: 'nav-team',
    route: '/team',
    target: '[data-tour="nav-team"]',
    placement: 'right',
    title: 'Team & Invitations',
    description:
      'Invite collaborators with live avatar search suggestions, manage Owner/Admin/Member roles, and track pending invitations.',
  },
  {
    id: 'nav-analytics',
    route: '/analytics',
    target: '[data-tour="nav-analytics"]',
    placement: 'right',
    title: 'Analytics & Insights',
    description:
      'Monitor completion rates, task priority distribution, overdue trends, and workload calculated directly from live database records.',
  },
  {
    id: 'nav-settings',
    route: '/settings',
    target: '[data-tour="nav-settings"]',
    placement: 'right',
    title: 'Workspace & Profile Settings',
    description:
      'Customize your display timezone, notification preferences, password security, and workspace configuration.',
  },
  {
    id: 'tour-trigger',
    route: '/dashboard',
    target: '[data-tour="tour-trigger"]',
    placement: 'bottom',
    title: 'Reopen Tour Anytime',
    description:
      'That covers the essentials! Click this highlighted Tour button anytime in the top bar to revisit this walkthrough.',
  },
];

const CARD_WIDTH = 340;
const CARD_EST_HEIGHT = 220;
const VIEWPORT_MARGIN = 14;
const SPOTLIGHT_PAD = 4;
const GAP = 14;

function computePopoverPosition(rect, placement) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(CARD_WIDTH, vw - VIEWPORT_MARGIN * 2);

  if (!rect) {
    return {
      style: {
        top: Math.max(VIEWPORT_MARGIN, (vh - CARD_EST_HEIGHT) / 2),
        left: Math.max(VIEWPORT_MARGIN, (vw - width) / 2),
        width,
      },
      arrowSide: null,
      arrowOffset: 0,
    };
  }

  let top = rect.bottom + SPOTLIGHT_PAD + GAP;
  let left = rect.left + rect.width / 2 - width / 2;
  let arrowSide = 'top';

  if (placement === 'right') {
    const rightSpace = vw - (rect.right + SPOTLIGHT_PAD + GAP);
    if (rightSpace >= width + VIEWPORT_MARGIN) {
      left = rect.right + SPOTLIGHT_PAD + GAP;
      top = rect.top + rect.height / 2 - CARD_EST_HEIGHT / 2;
      arrowSide = 'left';
    } else {
      top = rect.bottom + SPOTLIGHT_PAD + GAP;
      left = rect.left;
      arrowSide = 'top';
    }
  } else if (placement === 'left') {
    const leftSpace = rect.left - SPOTLIGHT_PAD - GAP;
    if (leftSpace >= width + VIEWPORT_MARGIN) {
      left = rect.left - SPOTLIGHT_PAD - GAP - width;
      top = rect.top + rect.height / 2 - CARD_EST_HEIGHT / 2;
      arrowSide = 'right';
    }
  } else if (placement === 'bottom') {
    const bottomSpace = vh - (rect.bottom + SPOTLIGHT_PAD + GAP);
    if (bottomSpace < CARD_EST_HEIGHT && rect.top > CARD_EST_HEIGHT + VIEWPORT_MARGIN) {
      top = rect.top - SPOTLIGHT_PAD - GAP - CARD_EST_HEIGHT;
      arrowSide = 'bottom';
    }
  }

  // Clamp cleanly inside viewport
  left = Math.max(VIEWPORT_MARGIN, Math.min(left, vw - width - VIEWPORT_MARGIN));
  top = Math.max(VIEWPORT_MARGIN, Math.min(top, vh - CARD_EST_HEIGHT - VIEWPORT_MARGIN));

  const targetCenterX = rect.left + rect.width / 2;
  const targetCenterY = rect.top + rect.height / 2;
  const arrowOffset =
    arrowSide === 'top' || arrowSide === 'bottom'
      ? Math.max(20, Math.min(width - 20, targetCenterX - left))
      : Math.max(20, Math.min(CARD_EST_HEIGHT - 20, targetCenterY - top));

  return { style: { top, left, width }, arrowSide, arrowOffset };
}

/**
 * First-login welcome modal and interactive spotlight walkthrough that
 * auto-navigates across pages and persists dismissal/completion on the backend.
 */
export default function ProductTour({
  user,
  forceOpen,
  onClearForceOpen,
  onEnsureSidebarExpanded,
  onPersistTutorial,
}) {
  const location = useLocation();
  const navigate = useNavigate();

  // mode: 'hidden' | 'welcome' | 'tour'
  const [mode, setMode] = useState('hidden');
  const [sessionSkipped, setSessionSkipped] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);

  // Auto-open starter dialog on first login / reload when not permanently dismissed or skipped this session
  useEffect(() => {
    if (!user) return;
    if (forceOpen) {
      setDontShowAgain(Boolean(user.tutorialDismissed));
      setStepIndex(0);
      setMode('welcome');
      onClearForceOpen?.();
      return;
    }
    if (mode === 'hidden' && !user.tutorialDismissed && !sessionSkipped) {
      const timer = setTimeout(() => setMode('welcome'), 350);
      return () => clearTimeout(timer);
    }
  }, [user, forceOpen, mode, sessionSkipped, onClearForceOpen]);

  const activeStep = TOUR_STEPS[stepIndex];

  const measureTarget = useCallback(() => {
    if (mode !== 'tour' || !activeStep) {
      setTargetRect(null);
      return false;
    }
    const el = document.querySelector(activeStep.target);
    if (!el) {
      setTargetRect(null);
      return false;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setTargetRect(null);
      return false;
    }
    setTargetRect({
      top: Math.round(r.top),
      left: Math.round(r.left),
      right: Math.round(r.right),
      bottom: Math.round(r.bottom),
      width: Math.round(r.width),
      height: Math.round(r.height),
    });
    return true;
  }, [mode, activeStep]);

  // Navigate automatically if the current step lives on another page, and continuously
  // re-measure during layout/scrollbar/sidebar transitions so the outline stays pixel-locked.
  useEffect(() => {
    if (mode !== 'tour' || !activeStep) return;

    if (activeStep.placement === 'right') {
      onEnsureSidebarExpanded?.();
    }

    if (activeStep.route && location.pathname !== activeStep.route) {
      navigate(activeStep.route);
    }

    measureTarget();

    // Keep re-measuring for ~900ms while route renders, scrollbars settle, and transitions finish
    let attempts = 0;
    const maxAttempts = 15;
    const timer = setInterval(() => {
      attempts += 1;
      measureTarget();
      if (attempts >= maxAttempts) {
        clearInterval(timer);
      }
    }, 60);

    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => measureTarget());
      observer.observe(document.documentElement);
      const targetEl = document.querySelector(activeStep.target);
      if (targetEl) observer.observe(targetEl);
    }

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      clearInterval(timer);
      observer?.disconnect();
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [mode, activeStep, location.pathname, navigate, measureTarget, onEnsureSidebarExpanded]);

  const handleLater = useCallback(async () => {
    setMode('hidden');
    if (dontShowAgain) {
      try {
        await onPersistTutorial?.({ tutorialDismissed: true });
      } catch {
        // Ignore transient network errors; keep hidden for this session
        setSessionSkipped(true);
      }
    } else {
      setSessionSkipped(true);
    }
  }, [dontShowAgain, onPersistTutorial]);

  const handleExplore = useCallback(async () => {
    if (dontShowAgain && !user?.tutorialDismissed) {
      try {
        await onPersistTutorial?.({ tutorialDismissed: true });
      } catch {
        // Non-blocking
      }
    }
    onEnsureSidebarExpanded?.();
    setStepIndex(0);
    setMode('tour');
  }, [dontShowAgain, user?.tutorialDismissed, onPersistTutorial, onEnsureSidebarExpanded]);

  const handleCloseTour = useCallback(() => {
    setSessionSkipped(true);
    setMode('hidden');
  }, []);

  const handleFinishTour = useCallback(async () => {
    setSessionSkipped(true);
    setMode('hidden');
    try {
      await onPersistTutorial?.({ tutorialCompleted: true });
    } catch {
      // Non-blocking
    }
  }, [onPersistTutorial]);

  // Keyboard shortcuts during spotlight tour
  useEffect(() => {
    if (mode !== 'tour') return;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        handleCloseTour();
      } else if (e.key === 'ArrowRight') {
        if (stepIndex < TOUR_STEPS.length - 1) {
          setStepIndex((i) => i + 1);
        } else {
          handleFinishTour();
        }
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        setStepIndex((i) => i - 1);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, stepIndex, handleCloseTour, handleFinishTour]);

  if (mode === 'hidden') return null;

  // 1. Starter Welcome Dialog
  if (mode === 'welcome') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fd-tour-welcome-title"
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#061833]/60 backdrop-blur-[2px]"
      >
        <div className="w-full max-w-md rounded-xl border border-[var(--fd-border)] bg-[var(--fd-surface)] shadow-[0_24px_60px_rgba(6,24,51,0.28)] p-6 space-y-5 fd-page-enter">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src="/images/logo.png"
                alt="FlowDesk logo"
                className="h-10 w-10 rounded-lg object-contain shrink-0"
              />
              <div>
                <h2
                  id="fd-tour-welcome-title"
                  className="text-lg font-semibold text-[var(--fd-text-primary)] leading-tight"
                >
                  Welcome to FlowDesk
                </h2>
                <p className="text-xs text-[var(--fd-text-muted)] mt-0.5">
                  Interactive Workspace Tour
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close tutorial dialog"
              onClick={handleLater}
              className="p-1 rounded-md text-[var(--fd-text-muted)] hover:text-[var(--fd-text-primary)] hover:bg-[var(--fd-surface-muted)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="text-sm text-[var(--fd-text-secondary)] leading-relaxed">
            Want a quick guided walkthrough? We&apos;ll highlight key controls and automatically walk you through Dashboard, My Tasks, Projects, Team, Analytics, and Settings.
          </p>

          <label className="flex items-center gap-2.5 text-xs font-medium text-[var(--fd-text-secondary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--fd-blue)] cursor-pointer"
            />
            <span>Don&apos;t show this again</span>
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--fd-divider)]">
            <Button variant="secondary" size="md" onClick={handleLater}>
              Later
            </Button>
            <Button variant="primary" size="md" onClick={handleExplore}>
              <span>Explore</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Active Interactive Spotlight Tour
  const {
    style: cardStyle,
    arrowSide,
    arrowOffset,
  } = computePopoverPosition(targetRect, activeStep.placement);
  const progressPct = ((stepIndex + 1) / TOUR_STEPS.length) * 100;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true">
      {/* Click-blocker overlay if no spotlight cutout is visible (does not dismiss on click) */}
      {!targetRect && (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-[#061833]/65 transition-opacity duration-300"
        />
      )}

      {/* Animated Spotlight Cutout + Focus Ring */}
      {targetRect && (
        <>
          <div
            aria-hidden="true"
            className="fixed rounded-lg pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{
              top: targetRect.top - SPOTLIGHT_PAD,
              left: targetRect.left - SPOTLIGHT_PAD,
              width: targetRect.width + SPOTLIGHT_PAD * 2,
              height: targetRect.height + SPOTLIGHT_PAD * 2,
              boxShadow: '0 0 0 9999px rgba(6, 24, 51, 0.62)',
              border: '2px solid #1868DB',
            }}
          />
          {/* Non-dismissing click shield so clicks outside the tour card don't close it or trigger background UI */}
          <div aria-hidden="true" className="fixed inset-0" />
        </>
      )}

      {/* Positioned Callout Card */}
      <div
        className="fixed rounded-xl border border-[var(--fd-border)] bg-[var(--fd-surface)] shadow-[0_18px_50px_rgba(6,24,51,0.3)] p-4 sm:p-5 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] z-[101]"
        style={cardStyle}
      >
        {/* Directional Pointer Arrow aligned dead-center with the highlighted target */}
        {arrowSide === 'top' && (
          <span
            aria-hidden="true"
            style={{ left: arrowOffset - 7 }}
            className="absolute -top-2 h-3.5 w-3.5 rotate-45 bg-[var(--fd-surface)] border-l border-t border-[var(--fd-border)]"
          />
        )}
        {arrowSide === 'bottom' && (
          <span
            aria-hidden="true"
            style={{ left: arrowOffset - 7 }}
            className="absolute -bottom-2 h-3.5 w-3.5 rotate-45 bg-[var(--fd-surface)] border-r border-b border-[var(--fd-border)]"
          />
        )}
        {arrowSide === 'left' && (
          <span
            aria-hidden="true"
            style={{ top: arrowOffset - 7 }}
            className="absolute -left-2 h-3.5 w-3.5 rotate-45 bg-[var(--fd-surface)] border-l border-b border-[var(--fd-border)]"
          />
        )}
        {arrowSide === 'right' && (
          <span
            aria-hidden="true"
            style={{ top: arrowOffset - 7 }}
            className="absolute -right-2 h-3.5 w-3.5 rotate-45 bg-[var(--fd-surface)] border-r border-t border-[var(--fd-border)]"
          />
        )}

        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--fd-blue)]">
            <Compass className="h-3.5 w-3.5" />
            <span>
              Step {stepIndex + 1} of {TOUR_STEPS.length}
            </span>
          </span>
          <button
            type="button"
            aria-label="Exit tutorial"
            onClick={handleCloseTour}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fd-text-muted)] hover:text-[var(--fd-text-primary)] cursor-pointer"
          >
            <span>Skip</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <h3 className="text-base font-semibold text-[var(--fd-text-primary)]">
          {activeStep.title}
        </h3>
        <p className="mt-1.5 text-xs text-[var(--fd-text-secondary)] leading-relaxed">
          {activeStep.description}
        </p>

        {/* Progress Bar */}
        <div className="mt-4 h-1.5 w-full rounded-full bg-[var(--fd-surface-muted)] overflow-hidden">
          <div
            className="h-full bg-[var(--fd-blue)] rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Navigation Controls */}
        <div className="mt-4 flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={isFirst}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </Button>

          {isLast ? (
            <Button variant="primary" size="sm" onClick={handleFinishTour}>
              <Check className="h-3.5 w-3.5" />
              <span>Finish</span>
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
            >
              <span>Next</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
