export type AppRoute =
  | 'home'
  | 'register'
  | 'access'
  | 'reveal'
  | 'rules'
  | 'organizer-login'
  | 'organizer';

export interface EventSettings {
  minBudget: number;
  maxBudget: number;
  currencySymbol: string;
  registrationOpen: boolean;
  registrationDeadline: string;
  eventDate: string;
  eventVenue: string;
  eventInstructions: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  createdAt: string;
}

export interface PublicConfig {
  settings: EventSettings;
  participantCount: number;
  drawCompleted: boolean;
  drawCompletedAt: string | null;
  announcements: Announcement[];
}

export interface RegistrationResponse {
  participant: {
    id: string;
    fullName: string;
    giftHint: string;
    registeredAt: string;
  };
  accessCode: string;
  settings: EventSettings;
}

export interface ParticipantAccessResult {
  verified: true;
  drawCompleted: boolean;
  drawCompletedAt?: string | null;
  participant: {
    fullName: string;
    giftHint?: string;
    registeredAt: string;
  };
  assignment?: {
    recipientName: string;
    recipientGiftHint: string | null;
  };
  settings: EventSettings;
  announcements: Announcement[];
}

export interface OrganizerParticipant {
  id: string;
  fullName: string;
  giftHint: string;
  registeredAt: string;
  addedByOrganizer: boolean;
}

export interface ExclusionPair {
  id: string;
  participantAId: string;
  participantBId: string;
  createdAt: string;
}

export interface OrganizerDashboardData {
  settings: EventSettings;
  participants: OrganizerParticipant[];
  exclusions: ExclusionPair[];
  announcements: Announcement[];
  draw: {
    completed: boolean;
    completedAt: string | null;
    matchedCount: number;
  };
  authMode: 'env' | 'claimed';
}
