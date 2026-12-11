import { ArrowRight } from 'lucide-react';
import { EVENT_RULES, formatBudget } from '../constants';
import type { AppRoute, PublicConfig } from '../types';

interface RulesPageProps {
  publicConfig: PublicConfig | null;
  onNavigate: (route: AppRoute) => void;
}

export function RulesPage({ publicConfig, onNavigate }: RulesPageProps) {
  const settings = publicConfig?.settings;
  const budget = settings
    ? formatBudget(settings.minBudget, settings.maxBudget, settings.currencySymbol)
    : '₹250 – ₹500';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
      <div className="border-b border-[#E3DDD3] pb-8">
        <p className="text-xs uppercase tracking-[0.16em] text-[#8B1E2E] font-semibold">
          Ashayam Foundation · Official Guidelines
        </p>
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#16221C] mt-2">
          Secret Santa 2026 Rules
        </h1>
        <p className="text-base text-[#4A5952] leading-relaxed mt-4 max-w-2xl">
          Our Secret Santa exchange is all about kindness, surprise, and celebrating our volunteer
          community. Please follow these six rules to make the celebration memorable for everyone.
        </p>
      </div>

      {/* Key Event Parameters */}
      <div className="py-6 border-b border-[#E3DDD3] flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#4A5952]">
        <span>
          <strong className="text-[#16221C]">Gift Budget:</strong>{' '}
          <span className="tabular-nums">{budget}</span>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="text-[#16221C]">Registration Closes:</strong>{' '}
          {settings?.registrationDeadline || 'December 20, 2026'}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="text-[#16221C]">Celebration:</strong>{' '}
          {settings?.eventDate || 'December 24, 2026'}
        </span>
      </div>

      {/* Official 6 Rules */}
      <ol className="mt-10 divide-y divide-[#E3DDD3]">
        {EVENT_RULES.map((rule) => (
          <li
            key={rule.number}
            className="py-7 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 items-baseline"
          >
            <span className="sm:col-span-2 font-serif text-2xl font-medium text-[#B5893D] tabular-nums">
              {rule.number}.
            </span>
            <div className="sm:col-span-10">
              <h2 className="font-serif text-xl font-semibold text-[#16221C]">{rule.title}</h2>
              <p className="text-sm sm:text-base text-[#4A5952] leading-relaxed mt-1.5 max-w-2xl">
                {rule.detail}
              </p>
            </div>
          </li>
        ))}
      </ol>

      {/* Instructions & Quick FAQ */}
      <section className="mt-10 bg-white border border-[#E3DDD3] rounded-lg p-6 sm:p-8">
        <h2 className="font-serif text-2xl font-semibold text-[#16221C]">
          Frequently Asked Questions
        </h2>
        <div className="mt-6 space-y-5 text-sm">
          <div>
            <h3 className="font-semibold text-[#16221C]">
              Do I need a Google account or email to join?
            </h3>
            <p className="text-[#4A5952] leading-relaxed mt-1">
              No. You only need your full name to register. Right after registering, you will get a
              private secret code to view your match later.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[#16221C]">
              Can anyone else see who I got matched with?
            </h3>
            <p className="text-[#4A5952] leading-relaxed mt-1">
              No. Pairings are generated randomly on the server and never published publicly. Only
              your full name combined with your personal secret code unlocks your individual
              recipient.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[#16221C]">
              What if I lose my secret access code?
            </h3>
            <p className="text-[#4A5952] leading-relaxed mt-1">
              Contact the Ashayam Foundation event organizer. They can reset your access code and
              give you a fresh one while keeping your assigned match completely unchanged.
            </p>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#E3DDD3] flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate(publicConfig?.drawCompleted ? 'access' : 'register')}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#14422E] hover:bg-[#0B261A] rounded-md transition-colors cursor-pointer"
          >
            {publicConfig?.drawCompleted ? 'Check My Secret Match' : 'Register Now'}
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('access')}
            className="text-sm font-medium text-[#14422E] hover:underline underline-offset-4 cursor-pointer"
          >
            Go to Participant Access
          </button>
        </div>
      </section>
    </div>
  );
}
