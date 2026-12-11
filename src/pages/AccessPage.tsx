import { useState, type FormEvent } from 'react';
import { AlertCircle, Clock, KeyRound, Lock } from 'lucide-react';
import { api, ApiError } from '../api';
import { formatBudget } from '../constants';
import type { AppRoute, ParticipantAccessResult, PublicConfig } from '../types';

interface AccessPageProps {
  publicConfig: PublicConfig | null;
  verifiedAccess: ParticipantAccessResult | null;
  onVerified: (result: ParticipantAccessResult) => void;
  onNavigate: (route: AppRoute) => void;
}

export function AccessPage({
  publicConfig,
  verifiedAccess,
  onVerified,
  onNavigate,
}: AccessPageProps) {
  const [fullName, setFullName] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2 || accessCode.trim().length < 6) {
      setError('Please enter both your registered full name and your secret access code.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await api.accessParticipant(fullName.trim(), accessCode.trim());
      onVerified(data);
      if (data.drawCompleted && data.assignment) {
        onNavigate('reveal');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to verify your details right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Verified volunteer, but organizer has not run the draw yet
  if (verifiedAccess && !verifiedAccess.drawCompleted) {
    const budget = formatBudget(
      verifiedAccess.settings.minBudget,
      verifiedAccess.settings.maxBudget,
      verifiedAccess.settings.currencySymbol
    );

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white border border-[#E3DDD3] rounded-lg p-6 sm:p-10">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#14422E] font-semibold">
            <Clock className="w-4 h-4 text-[#B5893D]" />
            Identity Verified · Draw Pending
          </div>

          <h1 className="font-serif text-3xl font-semibold text-[#16221C] mt-3">
            Hello, {verifiedAccess.participant.fullName}
          </h1>

          <p className="text-base text-[#4A5952] leading-relaxed mt-3">
            Your registration and secret code are confirmed! The Ashayam Foundation organizer has
            not conducted the Secret Santa draw yet. Once the draw is completed, return here with
            your same name and code to unwrap your assigned recipient.
          </p>

          <dl className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-[#E3DDD3] pt-6 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#66756E]">
                Approved Gift Budget
              </dt>
              <dd className="text-base font-semibold text-[#16221C] mt-1 tabular-nums">{budget}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-[#66756E]">
                Registration Closes
              </dt>
              <dd className="text-base font-semibold text-[#16221C] mt-1">
                {verifiedAccess.settings.registrationDeadline}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase tracking-wider text-[#66756E]">
                Event Instructions
              </dt>
              <dd className="text-sm text-[#4A5952] leading-relaxed mt-1">
                {verifiedAccess.settings.eventInstructions}
              </dd>
            </div>
          </dl>

          {verifiedAccess.announcements.length > 0 && (
            <div className="mt-8 border-t border-[#E3DDD3] pt-6">
              <p className="text-xs uppercase tracking-[0.14em] text-[#8B1E2E] font-semibold mb-3">
                Latest Announcements
              </p>
              <div className="space-y-3">
                {verifiedAccess.announcements.slice(0, 2).map((a) => (
                  <div key={a.id}>
                    <p className="text-sm font-semibold text-[#16221C]">{a.title}</p>
                    <p className="text-sm text-[#4A5952] mt-0.5">{a.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#14422E] hover:bg-[#0B261A] rounded-md transition-colors cursor-pointer"
            >
              Back to Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('rules')}
              className="text-sm font-medium text-[#14422E] hover:underline underline-offset-4 cursor-pointer"
            >
              Read Event Rules
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-7">
          <p className="text-xs uppercase tracking-[0.14em] text-[#8B1E2E] font-semibold">
            Private Participant Access
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#16221C] mt-2">
            Check Your Secret Santa Match
          </h1>
          <p className="text-base text-[#4A5952] leading-relaxed mt-3">
            Enter your registered full name and the unique secret access code you received at
            registration. Your assignment is shown privately to you alone.
          </p>

          <form
            onSubmit={handleSubmit}
            className="mt-8 bg-white border border-[#E3DDD3] rounded-lg p-6 sm:p-8 space-y-5"
          >
            {error && (
              <div
                role="alert"
                className="flex items-start gap-3 p-4 rounded-md bg-[#FDF2F4] border border-[#8B1E2E]/25 text-sm text-[#6E1623]"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="access-full-name"
                className="block text-sm font-semibold text-[#16221C] mb-1.5"
              >
                Registered Full Name
              </label>
              <input
                id="access-full-name"
                type="text"
                required
                autoComplete="name"
                placeholder="Enter the exact name you registered with"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-3 text-base bg-[#FAF8F4] border border-[#D4CCC0] rounded-md text-[#16221C] placeholder:text-[#86928C] focus:border-[#14422E] focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="access-secret-code"
                className="block text-sm font-semibold text-[#16221C] mb-1.5"
              >
                Secret Access Code
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#66756E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="access-secret-code"
                  type="text"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="ASH-XXXX-XXXX"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                  className="w-full pl-10 pr-4 py-3 font-mono text-base tracking-wider bg-[#FAF8F4] border border-[#D4CCC0] rounded-md text-[#16221C] placeholder:text-[#86928C] focus:border-[#14422E] focus:bg-white transition-colors uppercase"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-7 py-3.5 text-sm font-semibold text-white bg-[#14422E] hover:bg-[#0B261A] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
              >
                {submitting ? 'Verifying...' : 'Verify & Continue'}
              </button>
            </div>
          </form>
        </div>

        {/* Right Helpful Info Column */}
        <aside className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[#E3DDD3] pt-6 lg:pt-2 lg:pl-8 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#9C732C] font-semibold">
              Current Draw Status
            </p>
            <p className="font-serif text-xl font-semibold text-[#14422E] mt-1.5">
              {publicConfig?.drawCompleted
                ? 'Draw Complete — Ready to Unwrap'
                : 'Waiting for Organizer Draw'}
            </p>
            <p className="text-sm text-[#4A5952] leading-relaxed mt-2">
              {publicConfig?.drawCompleted
                ? 'The 2026 Secret Santa pairings are locked in. Verify your name and secret code to open your gift box.'
                : 'You can still verify your code now to check your registration status and event budget. Your match will appear here as soon as the organizer starts the draw.'}
            </p>
          </div>

          <div className="border-t border-[#E3DDD3] pt-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#16221C]">
              <Lock className="w-4 h-4 text-[#14422E]" />
              Lost Your Secret Code?
            </div>
            <p className="text-sm text-[#4A5952] leading-relaxed mt-1.5">
              For everyone’s privacy, codes cannot be looked up automatically. Simply ask the
              Ashayam Foundation event organizer—they can issue you a fresh secret code in seconds.
            </p>
          </div>

          {!publicConfig?.drawCompleted && (
            <div className="border-t border-[#E3DDD3] pt-6">
              <p className="text-sm text-[#4A5952]">Haven’t signed up yet?</p>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="mt-2 text-sm font-semibold text-[#8B1E2E] hover:underline underline-offset-4 cursor-pointer"
              >
                Register for Ashayam Secret Santa 2026
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
