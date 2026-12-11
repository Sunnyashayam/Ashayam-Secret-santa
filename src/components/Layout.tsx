import { useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppRoute, PublicConfig } from '../types';

interface LayoutProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  publicConfig: PublicConfig | null;
  children: ReactNode;
}

const NAV_ITEMS: ReadonlyArray<{ route: AppRoute; label: string }> = [
  { route: 'home', label: 'Home' },
  { route: 'register', label: 'Register' },
  { route: 'access', label: 'My Match' },
  { route: 'rules', label: 'Rules' },
  { route: 'organizer', label: 'Organizer' },
];

export function Layout({ route, onNavigate, publicConfig, children }: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isOrganizerActive = route === 'organizer' || route === 'organizer-login';
  const isAccessActive = route === 'access' || route === 'reveal';

  const primaryCtaTarget: AppRoute = publicConfig?.drawCompleted ? 'access' : 'register';
  const primaryCtaLabel = publicConfig?.drawCompleted ? 'Reveal My Match' : 'Join Secret Santa';

  function handleNav(target: AppRoute) {
    setMobileMenuOpen(false);
    onNavigate(target);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#16221C]">
      {/* Top Bar: strict 3-zone contract (Wordmark — Nav Links — Primary CTA) */}
      <header className="sticky top-0 z-40 bg-[#FAF8F4]/95 backdrop-blur-sm border-b border-[#E3DDD3]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#14422E] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#0B261A] transition-colors"
          >
            Ashayam Secret Santa
          </button>

          {/* Zone 2: 5 clean single-line text navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4A5952]"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                item.route === route ||
                (item.route === 'organizer' && isOrganizerActive) ||
                (item.route === 'access' && isAccessActive);
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'text-[#14422E] font-semibold'
                      : 'text-[#4A5952] hover:text-[#14422E]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#8B1E2E]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA (desktop) + mobile menu toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNav(primaryCtaTarget)}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-[#14422E] hover:bg-[#0B261A] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {primaryCtaLabel}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-md text-[#14422E] hover:bg-[#EFEAE0] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-[#E3DDD3] bg-[#FAF8F4] px-4 py-4 space-y-1"
          >
            {NAV_ITEMS.map((item) => {
              const active =
                item.route === route ||
                (item.route === 'organizer' && isOrganizerActive) ||
                (item.route === 'access' && isAccessActive);
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`block w-full text-left px-3 py-3 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EFEAE0] text-[#14422E] font-semibold'
                      : 'text-[#3A4A42] hover:bg-[#F3EFE8]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => handleNav(primaryCtaTarget)}
                className="w-full py-3 px-4 text-sm font-medium text-white bg-[#14422E] hover:bg-[#0B261A] rounded-md transition-colors cursor-pointer"
              >
                {primaryCtaLabel}
              </button>
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Quiet Institutional Footer */}
      <footer className="border-t border-[#E3DDD3] bg-[#F3EFE8] mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="font-serif text-base font-semibold text-[#14422E]">
              Ashayam Secret Santa 2026
            </p>
            <p className="text-sm text-[#526059] mt-1">
              Organised with love by Ashayam Foundation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#4A5952]">
            <button
              type="button"
              onClick={() => handleNav('register')}
              className="hover:text-[#14422E] transition-colors cursor-pointer whitespace-nowrap"
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => handleNav('access')}
              className="hover:text-[#14422E] transition-colors cursor-pointer whitespace-nowrap"
            >
              Participant Access
            </button>
            <button
              type="button"
              onClick={() => handleNav('rules')}
              className="hover:text-[#14422E] transition-colors cursor-pointer whitespace-nowrap"
            >
              Event Rules
            </button>
            <button
              type="button"
              onClick={() => handleNav('organizer')}
              className="hover:text-[#14422E] transition-colors cursor-pointer whitespace-nowrap"
            >
              Organizer Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
