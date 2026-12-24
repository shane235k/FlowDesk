import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { Button, Input } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { getApiErrorMessage } from '../../services/api.js';
import AuthSplitLayout from './AuthSplitLayout.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/dashboard';

  const [name, setName] = useState('');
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
      await register({ name, email, password });
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to create account'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout
      title="Create your FlowDesk account"
      subtitle="Start organizing workspaces and projects."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to={
              redirect !== '/dashboard'
                ? `/login?redirect=${encodeURIComponent(redirect)}`
                : '/login'
            }
            className="font-medium text-[var(--fd-blue)] hover:underline"
          >
            Sign in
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
          id="register-name"
          label="Full name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter your full name"
        />

        <Input
          id="register-email"
          label="Email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email"
        />

        <div className="relative">
          <Input
            id="register-password"
            label="Password"
            type={showPassword ? 'text' : 'password'}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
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
          <span>Create account</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </form>
    </AuthSplitLayout>
  );
}
