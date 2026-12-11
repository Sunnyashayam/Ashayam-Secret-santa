import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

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

export interface ParticipantRecord {
  id: string;
  fullName: string;
  normalizedName: string;
  giftHint: string;
  accessCodeHash: string;
  registeredAt: string;
  addedByOrganizer: boolean;
}

export interface ExclusionRecord {
  id: string;
  participantAId: string;
  participantBId: string;
  createdAt: string;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  message: string;
  createdAt: string;
}

export interface DrawState {
  completed: boolean;
  completedAt: string | null;
  assignments: Record<string, string>;
}

export interface StoreData {
  organizerPasswordHash: string | null;
  settings: EventSettings;
  participants: ParticipantRecord[];
  exclusions: ExclusionRecord[];
  announcements: AnnouncementRecord[];
  draw: DrawState;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'secret-santa.json');

// Verify path remains strictly inside DATA_DIR
if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path configuration.');
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function cleanDisplayName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function normalizeAccessCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Generates an unambiguous, cryptographically random participant access code
 * such as ASH-7K9M-2P4X.
 */
export function generateAccessCode(): string {
  const bytes = crypto.randomBytes(8);
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i++) {
    part1 += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    part2 += CODE_ALPHABET[bytes[i + 4] % CODE_ALPHABET.length];
  }
  return `ASH-${part1}-${part2}`;
}

export function hashSecret(value: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(value, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(value: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(value, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function constantTimeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function createDefaultStore(): StoreData {
  return {
    organizerPasswordHash: null,
    settings: {
      minBudget: 250,
      maxBudget: 500,
      currencySymbol: '₹',
      registrationOpen: true,
      registrationDeadline: 'December 20, 2026 at 6:00 PM',
      eventDate: 'December 24, 2026 at 4:00 PM',
      eventVenue: 'Ashayam Foundation Community Hall',
      eventInstructions:
        "Wrap your gift nicely and attach a tag with only your recipient's name — keep your own identity a secret until the celebration exchange.",
    },
    participants: [],
    exclusions: [],
    announcements: [
      {
        id: 'welcome-2026',
        title: 'Registrations Open for Ashayam Secret Santa 2026',
        message:
          'Register with your full name before the closing date and keep your personal secret code safe so you can unwrap your match once the draw goes live.',
        createdAt: new Date().toISOString(),
      },
    ],
    draw: {
      completed: false,
      completedAt: null,
      assignments: {},
    },
  };
}

let cachedStore: StoreData | null = null;

export function readStore(): StoreData {
  if (cachedStore) {
    return cachedStore;
  }

  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      const defaults = createDefaultStore();
      cachedStore = {
        organizerPasswordHash:
          typeof parsed.organizerPasswordHash === 'string' ? parsed.organizerPasswordHash : null,
        settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
        participants: Array.isArray(parsed.participants) ? parsed.participants : [],
        exclusions: Array.isArray(parsed.exclusions) ? parsed.exclusions : [],
        announcements: Array.isArray(parsed.announcements)
          ? parsed.announcements
          : defaults.announcements,
        draw: parsed.draw
          ? {
              completed: Boolean(parsed.draw.completed),
              completedAt: parsed.draw.completedAt ?? null,
              assignments: parsed.draw.assignments ?? {},
            }
          : defaults.draw,
      };
      return cachedStore;
    }
  } catch (err) {
    console.error('Failed to read store file, initializing fresh store:', err);
  }

  cachedStore = createDefaultStore();
  writeStore(cachedStore);
  return cachedStore;
}

export function writeStore(data: StoreData): void {
  cachedStore = data;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = path.resolve(DATA_DIR, `secret-santa.${crypto.randomUUID()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
}
