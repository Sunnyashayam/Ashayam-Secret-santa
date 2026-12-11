export const ASSETS = {
  heroGifts: '/src/assets/images/hero_christmas_gifts_1796999478137.jpg',
  communityExchange: '/src/assets/images/community_gift_exchange_1796999478342.jpg',
  velvetGiftBox: '/src/assets/images/velvet_gift_box_1796999479405.jpg',
} as const;

export const EVENT_RULES: ReadonlyArray<{ number: string; title: string; detail: string }> = [
  {
    number: '01',
    title: 'Participate sincerely',
    detail:
      'Every registered volunteer must participate sincerely so that no fellow volunteer is left without a gift during the celebration.',
  },
  {
    number: '02',
    title: 'Keep identities confidential',
    detail:
      "Keep your assigned person's identity confidential from the moment you unwrap your match until the official Christmas exchange.",
  },
  {
    number: '03',
    title: 'Respect the approved gift budget',
    detail:
      'Stay within the minimum and maximum gift budget set by the Ashayam Foundation organizers to keep the exchange fair and joyful for all.',
  },
  {
    number: '04',
    title: 'Give thoughtful gifts',
    detail:
      'Choose something warm, practical, or meaningful—even a small handwritten holiday card adds tremendous heart to your gift.',
  },
  {
    number: '05',
    title: 'Never reveal your recipient to others',
    detail:
      'Do not reveal your assigned recipient to other volunteers, and keep your personal access code private so your match stays a true surprise.',
  },
  {
    number: '06',
    title: 'Celebrate giving and friendship',
    detail:
      'Embrace the joy of togetherness, gratitude, and the community spirit that unites Ashayam Foundation volunteers all year round.',
  },
];

export function formatBudget(minBudget: number, maxBudget: number, currencySymbol: string): string {
  const minStr = minBudget.toLocaleString('en-IN');
  const maxStr = maxBudget.toLocaleString('en-IN');
  if (minBudget === maxBudget) {
    return `${currencySymbol}${maxStr}`;
  }
  return `${currencySymbol}${minStr} – ${currencySymbol}${maxStr}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
