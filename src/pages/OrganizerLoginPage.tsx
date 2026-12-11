import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Lock, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../api';

interface OrganizerLoginPageProps {
  onAuthenticated: (token: string) => void;
}

export function OrganizerLoginPage({ onAuthenticated }: OrganizerLoginPageProps) {
  const [authMode, setAuthMode] = useState<'loading' | 'env' | 'claimed' | 'unclaimed'>('loading');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getOrganizerAuthStatus()
      .then((res) => {
        if (active) setAuthMode(res.mode);
      })
      .catch(() => {
        if (active) setAuthMode('claimed');
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (authMode === 'unclaimed') {
      if (password.trim().length < 8) {
        setError('Please choose a password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match. Please re-enter them.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await api.setupOrganizerPassword(password.trim());
        setPassword('');
        setConfirmPassword('');
        onAuthenticated(res.token);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : 'Unable to save organizer password right now.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password.trim()) {
      setError('Please enter the organizer password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.loginOrganizer(password.trim());
      setPassword('');
      onAuthenticated(res.token);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-14 lg:py-20">
      <div className="bg-white border border-[#E3DDD3] rounded-lg p-6 sm:p-10">
        {authMode === 'loading' ? (
          <p className="text-sm text-[#526059]">Checking organizer access status...</p>
        ) : authMode === 'unclaimed' ? (
          <>
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#14422E] font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#B5893D]" />
              First-Time Organizer Setup
            </div>

            <h1 className="font-serif text-3xl font-semibold text-[#16221C] mt-2">
              Set Your Organizer Password
            </h1>

            <p className="text-sm text-[#4A5952] leading-relaxed mt-3">
              No administrator password has been configured yet. Create a secret organizer
              password below to protect the Ashayam Secret Santa 2026 dashboard. It will be
              securely hashed on the server and never stored in browser code.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-md bg-[#FDF2F4] border border-[#8B1E2E]/25 text-sm text-[#6E1623]"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="setup-org-password"
                  className="block text-sm font-semibold text-[#16221C] mb-1.5"
                >
                  New Organizer Password
                </label>
                <input
                  id="setup-org-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 text-base bg-[#FAF8F4] border border-[#D4CCC0] rounded-md text-[#16221C] focus:border-[#14422E] focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="setup-org-confirm"
                  className="block text-sm font-semibold text-[#16221C] mb-1.5"
                >
                  Confirm Organizer Password
                </label>
                <input
                  id="setup-org-confirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 text-base bg-[#FAF8F4] border border-[#D4CCC0] rounded-md text-[#16221C] focus:border-[#14422E] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-5 text-sm font-semibold text-white bg-[#14422E] hover:bg-[#0B261A] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
              >
                {submitting ? 'Securing Dashboard...' : 'Save Password & Enter Dashboard'}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#8B1E2E] font-semibold">
              <Lock className="w-4 h-4" />
              Restricted Access
            </div>

            <h1 className="font-serif text-3xl font-semibold text-[#16221C] mt-2">
              Organizer Sign In
            </h1>

            <p className="text-sm text-[#4A5952] leading-relaxed mt-3">
              Enter the Ashayam Foundation administrator password to manage volunteers, exclusions,
              gift budgets, announcements, and the Secret Santa draw.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-md bg-[#FDF2F4] border border-[#8B1E2E]/25 text-sm text-[#6E1623]"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="org-login-password"
                  className="block text-sm font-semibold text-[#16221C] mb-1.5"
                >
                  Administrator Password
                </label>
                <input
                  id="org-login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="Enter secret organizer password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 text-base bg-[#FAF8F4] border border-[#D4CCC0] rounded-md text-[#16221C] focus:border-[#14422E] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-5 text-sm font-semibold text-white bg-[#14422E] hover:bg-[#0B261A] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
              >
                {submitting ? 'Signing In...' : 'Sign In to Dashboard'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
