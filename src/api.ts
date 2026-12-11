import type {
  Announcement,
  EventSettings,
  ExclusionPair,
  OrganizerDashboardData,
  OrganizerParticipant,
  ParticipantAccessResult,
  PublicConfig,
  RegistrationResponse,
} from './types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.error === 'string' && data.error.trim().length > 0
        ? data.error
        : 'Something went wrong. Please try again.';
    throw new ApiError(message, res.status);
  }

  return data as T;
}

export const api = {
  getPublicConfig(): Promise<PublicConfig> {
    return requestJson<PublicConfig>('/api/public/config');
  },

  registerParticipant(fullName: string, giftHint: string): Promise<RegistrationResponse> {
    return requestJson<RegistrationResponse>('/api/participants/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, giftHint }),
    });
  },

  accessParticipant(fullName: string, accessCode: string): Promise<ParticipantAccessResult> {
    return requestJson<ParticipantAccessResult>('/api/participants/access', {
      method: 'POST',
      body: JSON.stringify({ fullName, accessCode }),
    });
  },

  getOrganizerAuthStatus(): Promise<{ mode: 'env' | 'claimed' | 'unclaimed' }> {
    return requestJson<{ mode: 'env' | 'claimed' | 'unclaimed' }>('/api/organizer/auth-status');
  },

  setupOrganizerPassword(password: string): Promise<{ token: string }> {
    return requestJson<{ token: string }>('/api/organizer/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  loginOrganizer(password: string): Promise<{ token: string }> {
    return requestJson<{ token: string }>('/api/organizer/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  getOrganizerDashboard(token: string): Promise<OrganizerDashboardData> {
    return requestJson<OrganizerDashboardData>('/api/organizer/dashboard', {}, token);
  },

  addParticipantManually(
    token: string,
    fullName: string,
    giftHint: string
  ): Promise<{ participant: OrganizerParticipant; accessCode: string }> {
    return requestJson(
      '/api/organizer/participants',
      {
        method: 'POST',
        body: JSON.stringify({ fullName, giftHint }),
      },
      token
    );
  },

  resetParticipantCode(
    token: string,
    participantId: string
  ): Promise<{ participantId: string; fullName: string; accessCode: string }> {
    return requestJson(
      `/api/organizer/participants/${encodeURIComponent(participantId)}/reset-code`,
      { method: 'POST' },
      token
    );
  },

  removeParticipant(token: string, participantId: string): Promise<{ removedId: string }> {
    return requestJson(
      `/api/organizer/participants/${encodeURIComponent(participantId)}`,
      { method: 'DELETE' },
      token
    );
  },

  updateSettings(
    token: string,
    settings: EventSettings
  ): Promise<{ settings: EventSettings }> {
    return requestJson(
      '/api/organizer/settings',
      {
        method: 'PUT',
        body: JSON.stringify(settings),
      },
      token
    );
  },

  addExclusion(
    token: string,
    participantAId: string,
    participantBId: string
  ): Promise<{ exclusion: ExclusionPair }> {
    return requestJson(
      '/api/organizer/exclusions',
      {
        method: 'POST',
        body: JSON.stringify({ participantAId, participantBId }),
      },
      token
    );
  },

  removeExclusion(token: string, exclusionId: string): Promise<{ removedId: string }> {
    return requestJson(
      `/api/organizer/exclusions/${encodeURIComponent(exclusionId)}`,
      { method: 'DELETE' },
      token
    );
  },

  addAnnouncement(
    token: string,
    title: string,
    message: string
  ): Promise<{ announcement: Announcement }> {
    return requestJson(
      '/api/organizer/announcements',
      {
        method: 'POST',
        body: JSON.stringify({ title, message }),
      },
      token
    );
  },

  removeAnnouncement(token: string, announcementId: string): Promise<{ removedId: string }> {
    return requestJson(
      `/api/organizer/announcements/${encodeURIComponent(announcementId)}`,
      { method: 'DELETE' },
      token
    );
  },

  runDraw(token: string): Promise<{
    draw: { completed: boolean; completedAt: string | null; matchedCount: number };
    settings: EventSettings;
  }> {
    return requestJson('/api/organizer/draw', { method: 'POST' }, token);
  },

  resetDraw(token: string): Promise<{
    draw: { completed: boolean; completedAt: string | null; matchedCount: number };
  }> {
    return requestJson(
      '/api/organizer/reset-draw',
      {
        method: 'POST',
        body: JSON.stringify({ confirm: 'RESET' }),
      },
      token
    );
  },

  async downloadParticipantsCsv(token: string): Promise<void> {
    const res = await fetch('/api/organizer/export', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new ApiError(data?.error || 'Could not export participant list.', res.status);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ashayam-secret-santa-2026-participants.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
