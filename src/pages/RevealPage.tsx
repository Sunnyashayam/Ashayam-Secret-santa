import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, EyeOff, Gift, Lock, MapPin, RotateCcw } from 'lucide-react';
import { ASSETS, formatBudget } from '../constants';
import type { AppRoute, ParticipantAccessResult } from '../types';
import { ResilientImage } from '../components/ResilientImage';
import { Snowfall } from '../components/Snowfall';

interface RevealPageProps {
  verifiedAccess: ParticipantAccessResult | null;
  onClearSession: () => void;
  onNavigate: (route: AppRoute) => void;
}

const SPARKLES = [
  { x: -120, y: -90, color: '#CFA75E', size: 8, delay: 0.05 },
  { x: -75, y: -135, color: '#FAF8F4', size: 6, delay: 0.1 },
  { x: -20, y: -145, color: '#8B1E2E', size: 9, delay: 0.02 },
  { x: 40, y: -140, color: '#CFA75E', size: 7, delay: 0.08 },
  { x: 95, y: -115, color: '#FAF8F4', size: 8, delay: 0.12 },
  { x: 130, y: -70, color: '#CFA75E', size: 6, delay: 0.04 },
  { x: -140, y: -30, color: '#8B1E2E', size: 7, delay: 0.11 },
  { x: 145, y: -20, color: '#FAF8F4', size: 7, delay: 0.07 },
  { x: -95, y: 45, color: '#CFA75E', size: 6, delay: 0.14 },
  { x: 105, y: 50, color: '#8B1E2E', size: 6, delay: 0.09 },
];

export function RevealPage({ verifiedAccess, onClearSession, onNavigate }: RevealPageProps) {
  const [phase, setPhase] = useState<'wrapped' | 'opening' | 'revealed'>('wrapped');

  if (!verifiedAccess || !verifiedAccess.drawCompleted || !verifiedAccess.assignment) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16 text-center">
        <Lock className="w-8 h-8 text-[#14422E] mx-auto mb-4" strokeWidth={1.5} />
        <h1 className="font-serif text-3xl font-semibold text-[#16221C]">
          Verify Your Access Code First
        </h1>
        <p className="text-sm sm:text-base text-[#4A5952] leading-relaxed mt-3">
          To keep every volunteer’s match private, please enter your registered full name and
          personal secret code before opening your gift box.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('access')}
          className="mt-6 px-6 py-3 text-sm font-semibold text-white bg-[#14422E] hover:bg-[#0B261A] rounded-md transition-colors cursor-pointer"
        >
          Go to Participant Access
        </button>
      </div>
    );
  }

  const { participant, assignment, settings } = verifiedAccess;
  const budget = formatBudget(settings.minBudget, settings.maxBudget, settings.currencySymbol);

  function handleUnwrap() {
    if (phase !== 'wrapped') return;
    setPhase('opening');
    setTimeout(() => {
      setPhase('revealed');
    }, 650);
  }

  function handleLockAndExit() {
    onClearSession();
    onNavigate('home');
  }

  return (
    <div>
      {/* Festive Deep-Green Reveal Stage */}
      <section className="relative bg-[#113626] text-[#FAF8F4] overflow-hidden py-14 sm:py-20">
        <Snowfall density="festive" tone="gold" />

        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <p className="text-xs uppercase tracking-[0.18em] text-[#CFA75E] font-medium">
            Private Assignment for {participant.fullName}
          </p>

          <h1 className="font-serif text-3xl sm:text-5xl font-semibold mt-3">
            {phase === 'revealed'
              ? 'Your Secret Santa Match'
              : 'Your Christmas Gift Box Is Ready'}
          </h1>

          <p className="text-sm sm:text-base text-[#D7E2DC] mt-3 max-w-lg mx-auto">
            {phase === 'revealed'
              ? 'Keep this name completely confidential until the Ashayam Christmas celebration!'
              : 'Make sure nobody is peeking over your shoulder, then click the gift box below to unwrap your match.'}
          </p>

          {/* Interactive Gift Box / Reveal Card */}
          <div className="mt-10 min-h-[340px] flex items-center justify-center relative">
            <AnimatePresence mode="wait">
              {phase !== 'revealed' ? (
                <motion.button
                  key="gift-box-button"
                  type="button"
                  onClick={handleUnwrap}
                  aria-label="Click to open your Secret Santa gift box"
                  initial={{ scale: 0.96, opacity: 0 }}
                  animate={
                    phase === 'opening'
                      ? {
                          scale: [1, 1.06, 0.94, 1.08],
                          rotate: [0, -3, 3, -2, 0],
                          opacity: 1,
                        }
                      : { scale: 1, opacity: 1 }
                  }
                  exit={{ scale: 1.12, opacity: 0, transition: { duration: 0.28 } }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="group relative flex flex-col items-center focus-visible:outline-[#CFA75E] cursor-pointer"
                >
                  {/* Animated Gift Box Illustration */}
                  <div className="relative w-56 h-56 sm:w-64 sm:h-64 rounded-xl overflow-hidden border border-[#CFA75E]/40 shadow-2xl">
                    <ResilientImage
                      src={ASSETS.velvetGiftBox}
                      alt="Deep forest green Christmas gift box with burgundy satin ribbon"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      fallbackTitle="Tap to Open"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B261A]/85 via-[#0B261A]/20 to-transparent flex flex-col justify-end p-5">
                      <span className="font-serif text-lg font-semibold text-white">
                        {phase === 'opening' ? 'Unwrapping...' : 'Tap to Open Gift'}
                      </span>
                      <span className="text-xs text-[#E5DEC9] mt-0.5">
                        Click once to reveal your recipient
                      </span>
                    </div>
                  </div>
                </motion.button>
              ) : (
                <motion.div
                  key="reveal-card"
                  initial={{ opacity: 0, scale: 0.92, y: 18 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="relative w-full max-w-xl bg-[#FAF8F4] text-[#16221C] rounded-xl border border-[#CFA75E]/60 p-8 sm:p-10 shadow-2xl"
                >
                  {/* Festive burst particles on reveal */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 overflow-visible flex items-center justify-center"
                  >
                    {SPARKLES.map((s, idx) => (
                      <motion.span
                        key={idx}
                        initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                        animate={{ x: s.x, y: s.y, scale: [0, 1.2, 0.4], opacity: [1, 1, 0] }}
                        transition={{ duration: 0.85, delay: s.delay, ease: 'easeOut' }}
                        style={{
                          backgroundColor: s.color,
                          width: `${s.size}px`,
                          height: `${s.size}px`,
                        }}
                        className="absolute rounded-full"
                      />
                    ))}
                  </div>

                  {/* Classic Burgundy Ribbon Top Ornament */}
                  <div className="w-12 h-12 rounded-full bg-[#8B1E2E] text-white flex items-center justify-center mx-auto mb-5">
                    <Gift className="w-6 h-6" strokeWidth={1.75} />
                  </div>

                  <p className="text-xs uppercase tracking-[0.16em] text-[#8B1E2E] font-semibold">
                    You Are the Secret Santa For
                  </p>

                  <h2 className="font-serif text-4xl sm:text-5xl font-bold text-[#113626] mt-3">
                    {assignment.recipientName}
                  </h2>

                  {assignment.recipientGiftHint && (
                    <div className="mt-6 pt-5 border-t border-[#E3DDD3]">
                      <p className="text-xs uppercase tracking-[0.12em] text-[#66756E] font-semibold">
                        Their Gift Preference Hint
                      </p>
                      <p className="font-serif italic text-base sm:text-lg text-[#2C3A33] mt-1.5">
                        “{assignment.recipientGiftHint}”
                      </p>
                    </div>
                  )}

                  <div className="mt-7 pt-5 border-t border-[#E3DDD3] flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setPhase('wrapped')}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#14422E] border border-[#14422E]/35 hover:bg-[#F3EFE8] rounded-md transition-colors cursor-pointer"
                    >
                      <EyeOff className="w-4 h-4" />
                      Re-wrap Gift
                    </button>
                    <button
                      type="button"
                      onClick={handleLockAndExit}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#6E1623] hover:bg-[#FDF2F4] rounded-md transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Lock Screen & Exit
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* Gift Budget & Event Instructions */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-[#E3DDD3] rounded-lg p-6 sm:p-8">
          <h2 className="font-serif text-2xl font-semibold text-[#16221C]">
            Gift Guidelines & Event Instructions
          </h2>

          <dl className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-[#E3DDD3] pt-6 text-sm">
            <div>
              <dt className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#66756E] font-medium">
                <Gift className="w-3.5 h-3.5 text-[#8B1E2E]" />
                Gift Budget
              </dt>
              <dd className="text-base font-semibold text-[#16221C] mt-1.5 tabular-nums">
                {budget}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#66756E] font-medium">
                <Calendar className="w-3.5 h-3.5 text-[#14422E]" />
                Exchange Date
              </dt>
              <dd className="text-base font-semibold text-[#16221C] mt-1.5">
                {settings.eventDate}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#66756E] font-medium">
                <MapPin className="w-3.5 h-3.5 text-[#14422E]" />
                Venue
              </dt>
              <dd className="text-base font-semibold text-[#16221C] mt-1.5">
                {settings.eventVenue}
              </dd>
            </div>
          </dl>

          <p className="mt-6 pt-6 border-t border-[#E3DDD3] text-sm text-[#4A5952] leading-relaxed">
            {settings.eventInstructions}
          </p>

          <p className="mt-4 text-xs text-[#66756E]">
            You can return anytime to the <strong className="text-[#16221C]">My Match</strong>{' '}
            page with your full name and secret access code to revisit your recipient’s name.
          </p>
        </div>
      </section>
    </div>
  );
}
