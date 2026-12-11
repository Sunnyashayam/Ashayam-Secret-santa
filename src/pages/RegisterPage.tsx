import { useState, type FormEvent } from 'react';
import { Check, Copy, Download, ArrowRight, AlertCircle } from 'lucide-react';
import { api, ApiError } from '../api';
import { EVENT_RULES, formatBudget } from '../constants';
import type { AppRoute, PublicConfig, RegistrationResponse } from '../types';

interface RegisterPageProps {
  publicConfig: PublicConfig | null;
  onRegistered: () => void;
  onNavigate: (route: AppRoute) => void;
}

export function RegisterPage({ publicConfig, onRegistered, onNavigate }: RegisterPageProps) {
  const [fullName, setFullName] = useState('');
  const [giftHint, setGiftHint] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RegistrationResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const settings = publicConfig?.settings;
  const registrationClosed =
    Boolean(publicConfig?.drawCompleted) || (settings ? !settings.registrationOpen : false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.registerParticipant(trimmed, giftHint.trim());
      setResult(response);
      setFullName('');
      setGiftHint('');
      onRegistered();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to complete registration right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyCode() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.accessCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  function handleDownloadKeepsake() {
    if (!result) return;
    const budget = formatBudget(
      result.settings.minBudget,
      result.settings.maxBudget,
      result.settings.currencySymbol
    );
    const lines = [
      '============================================',
      '       ASHAYAM SECRET SANTA 2026',
      '        Spread Joy. Share Smiles.',
      '============================================',
      '',
      `Volunteer Name : ${result.participant.fullName}`,
      `Secret Code    : ${result.accessCode}`,
      `Gift Budget    : ${budget}`,
      `Celebration    : ${result.settings.eventDate}`,
      `Venue          : ${result.settings.eventVenue}`,
      '',
      'IMPORTANT: Keep this secret code private!',
      'Once the organizer conducts the draw, visit',
      'the "My Match" page and enter your full name',
      'and secret code above to reveal your recipient.',
      '',
      'Organised with love by Ashayam Foundation.',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ashayam-secret-santa-code-${result.participant.fullName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
      <div className="max-w-2xl mb-10">
        <p className="text-xs uppercase tracking-[0.14em] text-[#8B1E2E] font-semibold">
          Volunteer Registration
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#16221C] mt-2">
          Join Ashayam Secret Santa 2026
        </h1>
        <p className="text-base text-[#4A5952] leading-relaxed mt-3">
          No account creation, login, or email verification required. Simply register your full
          name and save your unique secret code.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left: Registration Form or Confirmation Card */}
        <div className="lg:col-span-7">
          {result ? (
            <div className="bg-white border border-[#14422E]/30 rounded-lg p-6 sm:p-10">
              <p className="text-xs uppercase tracking-[0.14em] text-[#14422E] font-semibold">
                Registration Confirmed
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#16221C] mt-2">
                Welcome to Secret Santa, {result.participant.fullName}
              </h2>
              <p className="text-sm sm:text-base text-[#4A5952] leading-relaxed mt-3">
                You are officially registered for Ashayam Secret Santa 2026. Please save your
                personal secret code below—you will need it to privately reveal your match once
                the draw is conducted.
              </p>

              {/* Secret Code Display */}
              <div className="mt-6 bg-[#113626] text-[#FAF8F4] rounded-lg p-6">
                <p className="text-xs uppercase tracking-[0.14em] text-[#CFA75E]">
                  Your Private Secret Access Code
                </p>
                <div className="mt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="font-mono text-2xl sm:text-3xl font-semibold tracking-wider tabular-nums select-all">
                    {result.accessCode}
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-white text-[#113626] hover:bg-[#F3EFE8] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-[#14422E]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Copy Code
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs text-[#D7E2DC] mt-3">
                  For your privacy, this code is shown only once and is stored securely as an
                  encrypted hash. Please write it down, take a screenshot, or download your
                  keepsake reminder below.
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleDownloadKeepsake}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#8B1E2E] hover:bg-[#6E1623] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  Download Secret Code Card
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('access')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#14422E] border border-[#14422E] hover:bg-[#14422E] hover:text-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  Go to Participant Access
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-6 pt-5 border-t border-[#E3DDD3]">
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="text-sm text-[#4A5952] hover:text-[#14422E] underline underline-offset-4 cursor-pointer"
                >
                  Register another volunteer
                </button>
              </div>
            </div>
          ) : registrationClosed ? (
            <div className="bg-white border border-[#E3DDD3] rounded-lg p-6 sm:p-10">
              <p className="text-xs uppercase tracking-[0.14em] text-[#8B1E2E] font-semibold">
                Registration Status
              </p>
              <h2 className="font-serif text-2xl font-semibold text-[#16221C] mt-2">
                {publicConfig?.drawCompleted
                  ? 'The Secret Santa Draw Is Complete'
                  : 'Registrations Are Currently Closed'}
              </h2>
              <p className="text-sm sm:text-base text-[#4A5952] leading-relaxed mt-3">
                {publicConfig?.drawCompleted
                  ? 'All registered volunteers have now been paired! Head over to My Match with your full name and secret access code to unwrap your recipient.'
                  : 'Registrations have been closed by the Ashayam Foundation organizer while preparations for the draw are underway. If you need assistance, please reach out to your coordinator.'}
              </p>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => onNavigate('access')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#14422E] hover:bg-[#0B261A] rounded-md transition-colors cursor-pointer"
                >
                  Open Participant Access
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="bg-white border border-[#E3DDD3] rounded-lg p-6 sm:p-10 space-y-6"
            >
              {/* Registration closing metadata */}
              <div className="pb-5 border-b border-[#E3DDD3] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526059]">
                <span className="font-semibold text-[#14422E]">Registrations Open</span>
                <span aria-hidden="true">·</span>
                <span>Closes: {settings?.registrationDeadline || 'December 20, 2026'}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Budget:{' '}
                  {settings
                    ? formatBudget(settings.minBudget, settings.maxBudget, settings.currencySymbol)
                    : '₹250 – ₹500'}
                </span>
              </div>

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
                  htmlFor="volunteer-full-name"
                  className="block text-sm font-semibold text-[#16221C] mb-1.5"
                >
                  Your Full Name <span className="text-[#8B1E2E]">*</span>
                </label>
                <input
                  id="volunteer-full-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  placeholder="e.g., Ananya Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-3 text-base bg-[#FAF8F4] border border-[#D4CCC0] rounded-md text-[#16221C] placeholder:text-[#86928C] focus:border-[#14422E] focus:bg-white transition-colors"
                />
                <p className="text-xs text-[#526059] mt-1.5">
                  Please use the name your fellow volunteers know you by. Duplicate registrations
                  under the same name are automatically prevented.
                </p>
              </div>

              <div>
                <label
                  htmlFor="volunteer-gift-hint"
                  className="block text-sm font-semibold text-[#16221C] mb-1.5"
                >
                  Optional Gift Preference or Hint
                </label>
                <textarea
                  id="volunteer-gift-hint"
                  rows={3}
                  maxLength={160}
                  placeholder="e.g., I love filter coffee, notebooks, indoor plants, or dark chocolate (optional)"
                  value={giftHint}
                  onChange={(e) => setGiftHint(e.target.value)}
                  className="w-full px-4 py-3 text-sm bg-[#FAF8F4] border border-[#D4CCC0] rounded-md text-[#16221C] placeholder:text-[#86928C] focus:border-[#14422E] focus:bg-white transition-colors resize-none"
                />
                <p className="text-xs text-[#526059] mt-1.5">
                  Only your assigned Secret Santa will see this hint after the draw.
                </p>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-7 py-3.5 text-sm font-semibold text-white bg-[#14422E] hover:bg-[#0B261A] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  {submitting ? 'Registering...' : 'Complete Registration'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Right: Event Rules & Closing Details */}
        <aside className="lg:col-span-5 space-y-8">
          <div className="border-t border-[#E3DDD3] pt-6">
            <h2 className="font-serif text-xl font-semibold text-[#16221C]">
              Secret Santa Event Rules
            </h2>
            <p className="text-sm text-[#526059] mt-1.5">
              Please keep these six simple guidelines in mind when you join.
            </p>

            <ol className="mt-5 space-y-4">
              {EVENT_RULES.map((rule) => (
                <li key={rule.number} className="flex items-start gap-3 text-sm">
                  <span className="font-serif font-semibold text-[#B5893D] tabular-nums shrink-0 w-6">
                    {rule.number}.
                  </span>
                  <div>
                    <p className="font-semibold text-[#16221C]">{rule.title}</p>
                    <p className="text-[#4A5952] leading-relaxed mt-0.5">{rule.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
