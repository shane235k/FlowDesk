import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, LogOut, Menu, X } from 'lucide-react';
import { Avatar, Button } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';

const NAV_LINKS = [
  { to: '/features', label: 'Features' },
  { to: '/solutions', label: 'Solutions' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/about', label: 'About' },
];

/**
 * Shared public layout with a translucent glass navbar, session-aware auth controls,
 * smooth page-entry transitions, and a clean FlowDesk footer.
 */
export default function PublicLayout({ heroMode = false, children }) {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 24);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  async function handleLogout() {
    await logout();
    navigate('/', { replace: true });
  }

  const overHero = heroMode && !scrolled;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--fd-bg)] text-[var(--fd-text-primary)]">
      {/* Floating Translucent Glass Navbar */}
      <header className="fixed top-0 left-0 right-0 z-50 px-3 sm:px-6 pt-3 transition-all duration-300">
        <div
          className={[
            'max-w-6xl mx-auto h-14 px-4 sm:px-5 rounded-xl border backdrop-blur-md transition-all duration-300 flex items-center justify-between gap-4',
            overHero
              ? 'bg-white/15 border-white/30 text-white shadow-[0_8px_30px_rgba(23,43,77,0.12)]'
              : 'bg-white/85 border-[var(--fd-border)] text-[var(--fd-text-primary)] shadow-[0_4px_20px_rgba(23,43,77,0.06)]',
          ].join(' ')}
        >
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2 shrink-0 group">
            <img
              src="/images/logo.png"
              alt="FlowDesk logo"
              className="h-8 w-8 rounded-md object-contain shrink-0"
            />
            <span
              className={[
                'text-sm font-semibold tracking-tight transition-colors',
                overHero ? 'text-white' : 'text-[var(--fd-text-primary)]',
              ].join(' ')}
            >
              FlowDesk
            </span>
          </Link>

          {/* Center Nav Links */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Public navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  [
                    'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150',
                    overHero
                      ? isActive
                        ? 'bg-white/20 text-white'
                        : 'text-white/90 hover:text-white hover:bg-white/15'
                      : isActive
                      ? 'bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)]'
                      : 'text-[var(--fd-text-secondary)] hover:text-[var(--fd-text-primary)] hover:bg-[var(--fd-surface-muted)]',
                  ].join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Session-Aware Auth Controls */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {loading ? (
              <div className="h-8 w-36 rounded-lg bg-white/20 animate-pulse" />
            ) : isAuthenticated ? (
              <>
                <div
                  className={[
                    'flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs font-medium border',
                    overHero
                      ? 'border-white/25 bg-white/10 text-white'
                      : 'border-[var(--fd-border)] bg-[var(--fd-surface-muted)] text-[var(--fd-text-primary)]',
                  ].join(' ')}
                >
                  <Avatar name={user?.name} src={user?.avatarUrl} size="xs" />
                  <span className="max-w-[110px] truncate">{user?.name}</span>
                </div>

                <Link to="/dashboard">
                  <Button variant={overHero ? 'secondary' : 'primary'} size="sm">
                    <span>Go to Dashboard</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  className={[
                    'inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer',
                    overHero
                      ? 'text-white/90 hover:text-white hover:bg-white/15'
                      : 'text-[var(--fd-text-secondary)] hover:text-[var(--fd-text-primary)] hover:bg-[var(--fd-surface-muted)]',
                  ].join(' ')}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className={[
                    'inline-flex items-center h-8 px-3 rounded-lg text-xs font-medium transition-colors',
                    overHero
                      ? 'text-white hover:bg-white/15'
                      : 'text-[var(--fd-text-primary)] hover:bg-[var(--fd-surface-muted)]',
                  ].join(' ')}
                >
                  Sign in
                </Link>
                <Link to="/register">
                  <Button
                    variant="primary"
                    size="sm"
                    className={overHero ? 'shadow-sm' : ''}
                  >
                    Create Free Account
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className={[
              'md:hidden p-1.5 rounded-lg transition-colors cursor-pointer',
              overHero ? 'text-white hover:bg-white/15' : 'text-[var(--fd-text-primary)] hover:bg-[var(--fd-surface-muted)]',
            ].join(' ')}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Glass Dropdown */}
        {mobileOpen && (
          <div className="md:hidden max-w-6xl mx-auto mt-2 p-3 rounded-xl bg-white/95 backdrop-blur-md border border-[var(--fd-border)] shadow-[var(--fd-shadow-modal)] space-y-2 fd-page-enter">
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    [
                      'px-3 py-2 rounded-lg text-xs font-medium transition-colors',
                      isActive
                        ? 'bg-[var(--fd-blue-tint-sm)] text-[var(--fd-blue)]'
                        : 'text-[var(--fd-text-primary)] hover:bg-[var(--fd-surface-muted)]',
                    ].join(' ')
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </div>

            <div className="pt-2 border-t border-[var(--fd-divider)] flex flex-col gap-2">
              {isAuthenticated ? (
                <>
                  <Link to="/dashboard">
                    <Button variant="primary" size="sm" className="w-full">
                      Go to Dashboard
                    </Button>
                  </Link>
                  <Button variant="secondary" size="sm" onClick={handleLogout} className="w-full">
                    Sign out ({user?.name})
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/register">
                    <Button variant="primary" size="sm" className="w-full">
                      Create Free Account
                    </Button>
                  </Link>
                  <Link to="/login">
                    <Button variant="secondary" size="sm" className="w-full">
                      Sign in
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content with smooth route transition */}
      <main key={location.pathname} className="flex-1 fd-page-enter">
        {children}
      </main>

      {/* Clean White Footer */}
      <footer className="bg-[var(--fd-surface)] border-t border-[var(--fd-divider)] py-10 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <Link to="/" className="inline-flex items-center gap-2">
              <img
                src="/images/logo.png"
                alt="FlowDesk logo"
                className="h-7 w-7 rounded-md object-contain shrink-0"
              />
              <span className="text-sm font-semibold text-[var(--fd-text-primary)]">FlowDesk</span>
            </Link>
            <p className="text-xs text-[var(--fd-text-muted)]">
              Workspace-based project and task management built for modern teams.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-[var(--fd-text-secondary)]">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="hover:text-[var(--fd-blue)] transition-colors"
              >
                {item.label}
              </Link>
            ))}
            {isAuthenticated ? (
              <Link to="/dashboard" className="font-medium text-[var(--fd-blue)] hover:underline">
                Dashboard
              </Link>
            ) : (
              <Link to="/login" className="font-medium text-[var(--fd-blue)] hover:underline">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
