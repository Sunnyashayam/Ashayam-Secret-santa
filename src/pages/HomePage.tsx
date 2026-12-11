import { ArrowRight, Calendar, Gift, Lock, MapPin } from 'lucide-react';
import { ASSETS, formatBudget } from '../constants';
import type { AppRoute, PublicConfig } from '../types';
import { ResilientImage } from '../components/ResilientImage';
import { Snowfall } from '../components/Snowfall';

interface HomePageProps {
  publicConfig: PublicConfig | null;
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
}

export function HomePage({ publicConfig, loading, onNavigate }: HomePageProps) {
  const settings = publicConfig?.settings;
  const budgetText = settings
    ? formatBudget(settings.minBudget, settings.maxBudget, settings.currencySymbol)
    : '₹250 – ₹500';

  const statusText = publicConfig?.drawCompleted
    ? 'Draw Completed'
    : settings?.registrationOpen
      ? 'Registrations Open'
      : 'Registrations Closed';

  return (
    <div>
      {/* Editorial Christmas Hero */}
      <section className="relative bg-[#113626] text-[#FAF8F4] overflow-hidden">
        <Snowfall density="light" tone="light" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs tracking-[0.18em] uppercase text-[#CFA75E] font-medium mb-4">
                Ashayam Foundation · Christmas 2026
              </p>

              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.4rem] leading-[1.1] font-semibold tracking-tight text-[#FAF8F4]">
                Ashayam Secret Santa 2026
              </h1>

              <p className="font-serif italic text-xl sm:text-2xl text-[#E5DEC9] mt-3">
                Spread Joy. Share Smiles.
              </p>

              <p className="text-base text-[#D7E2DC] leading-relaxed mt-6 max-w-xl">
                Join your fellow Ashayam Foundation volunteers for our annual Christmas gift
                exchange. Register with just your full name—no account or email sign-up
                needed—and unwrap your secret match once the draw begins.
              </p>

              {/* Single primary CTA + subtle text secondary link */}
              <div className="mt-8 flex flex-wrap items-center gap-5">
                {publicConfig?.drawCompleted ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('access')}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-[#8B1E2E] hover:bg-[#6E1623] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Reveal My Secret Match
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-[#8B1E2E] hover:bg-[#6E1623] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Join Secret Santa
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate(publicConfig?.drawCompleted ? 'rules' : 'access')}
                  className="text-sm font-medium text-[#E5DEC9] hover:text-white underline underline-offset-4 decoration-[#CFA75E]/60 transition-colors cursor-pointer whitespace-nowrap py-2"
                >
                  {publicConfig?.drawCompleted ? 'Read Event Rules' : 'Already registered? Check my match'}
                </button>
              </div>
            </div>

            {/* Right Framed Editorial Photography */}
            <div className="lg:col-span-6 flex">
              <div className="relative w-full rounded-lg overflow-hidden border border-[#CFA75E]/25 min-h-[260px] lg:min-h-[380px]">
                <ResilientImage
                  src={ASSETS.heroGifts}
                  alt="Handcrafted Christmas gifts wrapped in forest green linen and burgundy velvet ribbon by candlelight"
                  className="w-full h-full object-cover"
                  fallbackTitle="Ashayam Christmas Celebration"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Operational Utility Strip (full-width row below hero split, unboxed typographic metadata) */}
      <section className="border-b border-[#E3DDD3] bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#66756E] font-medium">
                Event Status
              </p>
              <p className="text-base font-semibold text-[#14422E] mt-1">
                {loading ? 'Loading...' : statusText}
              </p>
            </div>

            <div>
              <p className="text-xs uppercase tracking-wider text-[#66756E] font-medium">
                Approved Gift Budget
              </p>
              <p className="text-base font-semibold text-[#16221C] mt-1 tabular-nums">
                {loading ? '—' : budgetText}
              </p>
            </div>

            <div>
              <p className="text-xs uppercase tracking-wider text-[#66756E] font-medium">
                Registered Volunteers
              </p>
              <p className="text-base font-semibold text-[#16221C] mt-1 tabular-nums">
                {loading ? '—' : `${publicConfig?.participantCount ?? 0} Volunteers`}
              </p>
            </div>

            <div>
              <p className="text-xs uppercase tracking-wider text-[#66756E] font-medium">
                Registration Closes
              </p>
              <p className="text-base font-semibold text-[#16221C] mt-1">
                {loading ? '—' : settings?.registrationDeadline || 'Announced soon'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Active Announcements from Organizers */}
      {publicConfig && publicConfig.announcements.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12">
          <div className="border-y border-[#E3DDD3] py-6">
            <p className="text-xs uppercase tracking-[0.14em] text-[#8B1E2E] font-semibold mb-4">
              Announcements from Ashayam Foundation
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {publicConfig.announcements.slice(0, 2).map((item) => (
                <article key={item.id}>
                  <h2 className="font-serif text-lg font-semibold text-[#16221C]">{item.title}</h2>
                  <p className="text-sm text-[#4A5952] leading-relaxed mt-1.5">{item.message}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* How It Works — Clean Editorial Numbered Steps */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.14em] text-[#9C732C] font-semibold">
            Simple for Every Volunteer
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#16221C] mt-2">
            How the Gift Exchange Works
          </h2>
          <p className="text-base text-[#4A5952] leading-relaxed mt-3">
            Designed so anyone can participate in under a minute—no accounts, no passwords to
            remember, and complete privacy for every match.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-10 border-t border-[#E3DDD3] pt-10">
          <div>
            <p className="font-serif text-3xl text-[#B5893D] font-medium tabular-nums">01.</p>
            <h3 className="font-serif text-xl font-semibold text-[#16221C] mt-3">
              Register Your Name
            </h3>
            <p className="text-sm text-[#4A5952] leading-relaxed mt-2">
              Enter your full name on the registration page before registrations close. You may
              also share a short gift hint to help your Secret Santa.
            </p>
          </div>

          <div>
            <p className="font-serif text-3xl text-[#B5893D] font-medium tabular-nums">02.</p>
            <h3 className="font-serif text-xl font-semibold text-[#16221C] mt-3">
              Save Your Secret Code
            </h3>
            <p className="text-sm text-[#4A5952] leading-relaxed mt-2">
              Right after registering, you receive a private access code (like{' '}
              <span className="font-mono text-[#14422E]">ASH-7K9M-2P4X</span>). Save it or
              download your keepsake card.
            </p>
          </div>

          <div>
            <p className="font-serif text-3xl text-[#B5893D] font-medium tabular-nums">03.</p>
            <h3 className="font-serif text-xl font-semibold text-[#16221C] mt-3">
              Unwrap Your Match
            </h3>
            <p className="text-sm text-[#4A5952] leading-relaxed mt-2">
              Once the Ashayam organizer runs the draw, return to My Match with your name and
              code to open your gift box and discover your recipient.
            </p>
          </div>
        </div>
      </section>

      {/* Community Celebration Feature & Event Details */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-8">
        <div className="bg-white border border-[#E3DDD3] rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 min-h-[260px]">
            <ResilientImage
              src={ASSETS.communityExchange}
              alt="Ashayam Foundation volunteers exchanging wrapped Christmas gifts beside a decorated tree"
              className="w-full h-full object-cover"
              fallbackTitle="Ashayam Volunteers Celebrating Together"
            />
          </div>

          <div className="lg:col-span-6 p-8 sm:p-10 lg:p-12 flex flex-col justify-center">
            <p className="text-xs uppercase tracking-[0.14em] text-[#8B1E2E] font-semibold">
              Celebration Details
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#16221C] mt-2">
              Celebrating a Year of Kindness Together
            </h2>
            <p className="text-sm sm:text-base text-[#4A5952] leading-relaxed mt-3">
              {settings?.eventInstructions ||
                'Bring your wrapped gift labeled only with your recipient’s name to our Christmas celebration.'}
            </p>

            <dl className="mt-6 space-y-3 border-t border-[#E3DDD3] pt-6 text-sm">
              <div className="flex items-start gap-3">
                <Calendar className="w-4 h-4 text-[#14422E] mt-0.5 shrink-0" />
                <div>
                  <dt className="font-medium text-[#16221C]">Celebration Date</dt>
                  <dd className="text-[#4A5952]">{settings?.eventDate || 'December 24, 2026'}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#14422E] mt-0.5 shrink-0" />
                <div>
                  <dt className="font-medium text-[#16221C]">Venue</dt>
                  <dd className="text-[#4A5952]">
                    {settings?.eventVenue || 'Ashayam Foundation Community Hall'}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Gift className="w-4 h-4 text-[#14422E] mt-0.5 shrink-0" />
                <div>
                  <dt className="font-medium text-[#16221C]">Gift Budget</dt>
                  <dd className="text-[#4A5952] tabular-nums">{budgetText}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-[#14422E] mt-0.5 shrink-0" />
                <div>
                  <dt className="font-medium text-[#16221C]">Privacy Guarantee</dt>
                  <dd className="text-[#4A5952]">
                    Matches are generated securely on the server—only you can view your assigned
                    recipient.
                  </dd>
                </div>
              </div>
            </dl>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => onNavigate('rules')}
                className="px-5 py-2.5 text-sm font-semibold text-[#14422E] border border-[#14422E] hover:bg-[#14422E] hover:text-white rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                View All Event Rules
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="text-sm font-medium text-[#8B1E2E] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Register Now
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
