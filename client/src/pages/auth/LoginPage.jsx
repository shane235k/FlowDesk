import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { Button, Input } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { getApiErrorMessage } from '../../services/api.js';
import AuthSplitLayout from './AuthSplitLayout.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email, password });
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to sign in'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout
      title="Sign in to FlowDesk"
      subtitle="Access your workspaces, projects, and tasks."
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link
            to={
              redirect !== '/dashboard'
                ? `/register?redirect=${encodeURIComponent(redirect)}`
                : '/register'
            }
            className="font-medium text-[var(--fd-blue)] hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <div
            role="alert"
            className="p-2.5 text-xs font-medium text-[var(--fd-text-primary)] border border-[var(--fd-border-strong)] rounded-[var(--fd-radius-md)] bg-[var(--fd-surface)]"
          >
            {error}
          </div>
        )}

        <Input
          id="login-email"
          label="Email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email"
        />

        <div className="relative">
          <Input
            id="login-password"
            label="Password"
            type={showPassword ? 'text' : 'password'}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            inputClassName="pr-9"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-[30px] text-[var(--fd-text-muted)] hover:text-[var(--fd-text-primary)] cursor-pointer"
          >
            {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </div>

        <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
          <span>Sign in</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </form>
    </AuthSplitLayout>
  );
}
