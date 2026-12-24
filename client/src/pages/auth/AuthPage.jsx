import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { getApiErrorMessage } from '../../services/api.js';
import AuthHeroGraphic from './AuthHeroGraphic.jsx';

/**
 * Full-viewport split authentication page (single-page Login & Register)
 * inspired by the reference layout with smooth inline mode transitions
 * and FlowDesk's flat blue-and-white geometric right panel.
 */
export default function AuthPage({ initialMode = 'login' }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/dashboard';

  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === 'register';

  // Keep mode synchronized if navigated directly to /login or /register externally
  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  function toggleMode(nextMode) {
    if (nextMode === mode) return;
    setMode(nextMode);
    setError('');
    const basePath = nextMode === 'register' ? '/register' : '/login';
    const nextUrl =
      redirect !== '/dashboard'
        ? `${basePath}?redirect=${encodeURIComponent(redirect)}`
        : basePath;
    // Update URL smoothly without remounting the right-side geometric panel
    window.history.replaceState(null, '', nextUrl);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isRegister) {
        await register({ name, email, password });
      } else {
        await login({ email, password });
      }
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(
        getApiErrorMessage(
          err,
          isRegister ? 'Unable to create account' : 'Unable to sign in'
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[var(--fd-surface)]">
      {/* Left Narrow White Form Panel */}
      <aside className="w-full lg:w-[400px] xl:w-[430px] shrink-0 bg-[var(--fd-surface)] px-8 py-10 sm:px-11 sm:py-12 flex flex-col justify-start border-b lg:border-b-0 lg:border-r border-[var(--fd-divider)]">
        {/* Brand */}
        <Link to="/" className="inline-flex items-center gap-3 w-fit group">
          <img
            src="/images/logo.png"
            alt="FlowDesk logo"
            className="h-12 w-12 rounded-md object-contain shrink-0"
          />
          <span className="text-2xl font-bold tracking-tight text-[var(--fd-text-primary)] group-hover:text-[var(--fd-blue)] transition-colors">
            FlowDesk
          </span>
        </Link>

        {/* Heading + Inline Mode Switch */}
        <div className="mt-10 sm:mt-12">
          <h1
            key={`heading-${mode}`}
            className="text-[1.7rem] font-semibold tracking-tight leading-tight text-[var(--fd-text-primary)] fd-auth-text-swap"
          >
            {isRegister ? 'Create your account' : 'Log in to your account'}
          </h1>

          <p className="mt-2.5 text-[13.5px] font-medium text-[var(--fd-text-primary)]">
            {isRegister ? 'Already have an account? ' : "Don't have an account? "}
            <button
              type="button"
              onClick={() => toggleMode(isRegister ? 'login' : 'register')}
              className="font-semibold text-[var(--fd-blue)] hover:underline cursor-pointer"
            >
              {isRegister ? 'Log In' : 'Sign Up'}
            </button>
          </p>
        </div>

        {/* Single-Page Form with Smooth Field Expansion */}
        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-2.5 text-xs font-medium text-[var(--fd-text-primary)] border border-[var(--fd-border-strong)] rounded-[var(--fd-radius-md)] bg-[var(--fd-surface-muted)] fd-auth-text-swap"
            >
              {error}
            </div>
          )}

          {/* Animated Full Name Field (expands smoothly for Register) */}
          <div
            className={[
              'grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
              isRegister ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 !mt-0 pointer-events-none',
            ].join(' ')}
            aria-hidden={!isRegister}
          >
            <div className="overflow-hidden">
              <div
                className={[
                  'flex flex-col gap-1 pb-0.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
                  isRegister ? 'translate-y-0' : '-translate-y-2',
                ].join(' ')}
              >
                <label
                  htmlFor="auth-name"
                  className="text-xs font-semibold text-[var(--fd-text-primary)]"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required={isRegister}
                  disabled={!isRegister}
                  tabIndex={isRegister ? 0 : -1}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  autoComplete="name"
                  className="w-full h-10 px-3 text-sm bg-[var(--fd-surface)] text-[var(--fd-text-primary)] placeholder:text-[var(--fd-text-muted)] border border-[var(--fd-border-strong)] rounded-[var(--fd-radius-md)] transition-colors focus:outline-none focus:border-[var(--fd-blue)] focus:ring-2 focus:ring-[var(--fd-blue-ring)]"
                />
              </div>
            </div>
          </div>

          {/* Email Address */}
          <div className="flex flex-col gap-1">
            <label
              htmlFor="auth-email"
              className="text-xs font-semibold text-[var(--fd-text-primary)]"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              autoComplete="email"
              className="w-full h-10 px-3 text-sm bg-[var(--fd-surface)] text-[var(--fd-text-primary)] placeholder:text-[var(--fd-text-muted)] border border-[var(--fd-border-strong)] rounded-[var(--fd-radius-md)] transition-colors focus:outline-none focus:border-[var(--fd-blue)] focus:ring-2 focus:ring-[var(--fd-blue-ring)]"
            />
          </div>

          {/* Password */}
          <div className="flex flex-col gap-1">
            <label
              htmlFor="auth-password"
              className="text-xs font-semibold text-[var(--fd-text-primary)]"
            >
              Password
            </label>
            <div className="relative flex items-center">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                className="w-full h-10 pl-3 pr-10 text-sm bg-[var(--fd-surface)] text-[var(--fd-text-primary)] placeholder:text-[var(--fd-text-muted)] border border-[var(--fd-border-strong)] rounded-[var(--fd-radius-md)] transition-colors focus:outline-none focus:border-[var(--fd-blue)] focus:ring-2 focus:ring-[var(--fd-blue-ring)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 p-1 text-[var(--fd-text-muted)] hover:text-[var(--fd-text-primary)] cursor-pointer transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={submitting}
              className="px-6 h-10"
            >
              <span key={`btn-${mode}`} className="fd-auth-text-swap">
                {isRegister ? 'Create account' : 'Log in'}
              </span>
            </Button>
          </div>
        </form>
      </aside>

      {/* Right Full-Height Geometric Polar Mosaic Panel */}
      <AuthHeroGraphic />
    </div>
  );
}
