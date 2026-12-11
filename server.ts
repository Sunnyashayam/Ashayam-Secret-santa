import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { generateSecretSantaMatches } from './server/matcher.ts';
import {
  cleanDisplayName,
  constantTimeEqualStrings,
  generateAccessCode,
  hashSecret,
  normalizeAccessCode,
  normalizeName,
  readStore,
  verifySecret,
  writeStore,
} from './server/store.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral HMAC signing key (uses env secret when provided, otherwise in-memory 256-bit random)
const SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateLimitBucket>();

function createRateLimiter(bucketPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucketPrefix}:${ip}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);

    if (!existing || now > existing.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      const retryAfterSec = Math.ceil((existing.resetAt - now) / 1000);
      res.status(429).json({
        error: `Too many attempts. Please wait ${retryAfterSec} seconds and try again.`,
      });
      return;
    }

    existing.count += 1;
    next();
  };
}

function getEnvOrganizerPassword(): string | null {
  const raw = process.env.ORGANIZER_PASSWORD;
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim();
  }
  return null;
}

function issueOrganizerToken(): string {
  const payload = JSON.stringify({
    role: 'organizer',
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
    nonce: crypto.randomBytes(12).toString('hex'),
  });
  const encoded = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyOrganizerToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');

  if (!constantTimeEqualStrings(sig, expectedSig)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    if (parsed.role !== 'organizer') return false;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return false;
    return true;
  } catch {
    return false;
  }
}

function requireOrganizer(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Organizer authentication is required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!verifyOrganizerToken(token)) {
    res.status(401).json({ error: 'Organizer session expired or invalid. Please sign in again.' });
    return;
  }
  next();
}

function validateFullName(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Please enter your full name.' };
  }
  const cleaned = cleanDisplayName(raw);
  if (cleaned.length < 2) {
    return { ok: false, error: 'Full name must be at least 2 characters long.' };
  }
  if (cleaned.length > 80) {
    return { ok: false, error: 'Full name must be 80 characters or fewer.' };
  }
  // Reject control characters
  if (/[\x00-\x1F\x7F]/.test(cleaned)) {
    return { ok: false, error: 'Full name contains unsupported characters.' };
  }
  return { ok: true, value: cleaned };
}

function validateGiftHint(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/[\x00-\x1F\x7F]/g, '').slice(0, 160);
}

function escapeCsvCell(raw: string): string {
  let safe = raw.replace(/\r?\n/g, ' ').trim();
  // Prevent spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(safe)) {
    safe = `'${safe}`;
  }
  if (/[",]/.test(safe)) {
    safe = `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // Basic security headers (compatible with iframe preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Ensure store initializes on boot
  readStore();

  // =========================================================================
  // PUBLIC ROUTES (Never expose participant names, codes, or match mappings!)
  // =========================================================================

  app.get('/api/public/config', (_req, res) => {
    const store = readStore();
    res.json({
      settings: store.settings,
      participantCount: store.participants.length,
      drawCompleted: store.draw.completed,
      drawCompletedAt: store.draw.completedAt,
      announcements: store.announcements,
    });
  });

  const registerLimiter = createRateLimiter('register', 25, 10 * 60 * 1000);
  app.post('/api/participants/register', registerLimiter, (req, res) => {
    const store = readStore();

    if (store.draw.completed) {
      res.status(409).json({
        error:
          'The Secret Santa draw has already been completed, so new registrations are now closed.',
      });
      return;
    }

    if (!store.settings.registrationOpen) {
      res.status(403).json({
        error: 'Registrations are currently closed by the organizer.',
      });
      return;
    }

    const nameCheck = validateFullName(req.body?.fullName);
    if (!nameCheck.ok) {
      res.status(400).json({ error: nameCheck.error });
      return;
    }

    const fullName = nameCheck.value;
    const norm = normalizeName(fullName);
    const giftHint = validateGiftHint(req.body?.giftHint);

    const duplicate = store.participants.find((p) => p.normalizedName === norm);
    if (duplicate) {
      res.status(409).json({
        error:
          'A volunteer with this exact full name is already registered. If this is you and you misplaced your secret code, please contact the Ashayam organizer.',
      });
      return;
    }

    const accessCode = generateAccessCode();
    const record = {
      id: crypto.randomUUID(),
      fullName,
      normalizedName: norm,
      giftHint,
      accessCodeHash: hashSecret(accessCode),
      registeredAt: new Date().toISOString(),
      addedByOrganizer: false,
    };

    store.participants.push(record);
    writeStore(store);

    res.status(201).json({
      participant: {
        id: record.id,
        fullName: record.fullName,
        giftHint: record.giftHint,
        registeredAt: record.registeredAt,
      },
      accessCode,
      settings: store.settings,
    });
  });

  const accessLimiter = createRateLimiter('participant-access', 20, 5 * 60 * 1000);
  app.post('/api/participants/access', accessLimiter, (req, res) => {
    const store = readStore();

    const nameCheck = validateFullName(req.body?.fullName);
    if (!nameCheck.ok) {
      res.status(400).json({ error: 'Please enter both your registered full name and secret code.' });
      return;
    }

    const rawCode = typeof req.body?.accessCode === 'string' ? normalizeAccessCode(req.body.accessCode) : '';
    if (rawCode.length < 6 || rawCode.length > 32) {
      res.status(400).json({ error: 'Please enter a valid secret access code.' });
      return;
    }

    const norm = normalizeName(nameCheck.value);
    const participant = store.participants.find((p) => p.normalizedName === norm);

    // Perform verification even if participant is missing to minimize timing differences
    const dummyHash =
      '00000000000000000000000000000000:00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000';
    const isCodeValid = verifySecret(rawCode, participant ? participant.accessCodeHash : dummyHash);

    if (!participant || !isCodeValid) {
      res.status(401).json({
        error:
          'We could not verify that name and secret code combination. Please double-check your spelling and code.',
      });
      return;
    }

    if (!store.draw.completed) {
      res.json({
        verified: true,
        drawCompleted: false,
        participant: {
          fullName: participant.fullName,
          giftHint: participant.giftHint,
          registeredAt: participant.registeredAt,
        },
        settings: store.settings,
        announcements: store.announcements,
      });
      return;
    }

    const recipientId = store.draw.assignments[participant.id];
    const recipient = store.participants.find((p) => p.id === recipientId);

    if (!recipient) {
      res.status(409).json({
        error:
          'Your assignment is not yet available in the current draw. Please contact the organizer.',
      });
      return;
    }

    res.json({
      verified: true,
      drawCompleted: true,
      drawCompletedAt: store.draw.completedAt,
      participant: {
        fullName: participant.fullName,
        registeredAt: participant.registeredAt,
      },
      assignment: {
        recipientName: recipient.fullName,
        recipientGiftHint: recipient.giftHint || null,
      },
      settings: store.settings,
      announcements: store.announcements,
    });
  });

  // =========================================================================
  // ORGANIZER AUTHENTICATION ROUTES
  // =========================================================================

  app.get('/api/organizer/auth-status', (_req, res) => {
    const envPassword = getEnvOrganizerPassword();
    if (envPassword) {
      res.json({ mode: 'env' });
      return;
    }
    const store = readStore();
    if (store.organizerPasswordHash) {
      res.json({ mode: 'claimed' });
      return;
    }
    res.json({ mode: 'unclaimed' });
  });

  const authLimiter = createRateLimiter('organizer-auth', 15, 10 * 60 * 1000);

  // One-time first-run claim route (locks permanently once claimed or if env password is set)
  app.post('/api/organizer/setup', authLimiter, (req, res) => {
    if (getEnvOrganizerPassword()) {
      res.status(403).json({
        error: 'Organizer password is managed by server environment settings.',
      });
      return;
    }

    const store = readStore();
    if (store.organizerPasswordHash) {
      res.status(403).json({
        error: 'An organizer password has already been configured. Please sign in.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({
        error: 'Please choose an organizer password between 8 and 128 characters.',
      });
      return;
    }

    store.organizerPasswordHash = hashSecret(password);
    writeStore(store);

    const token = issueOrganizerToken();
    res.status(201).json({ token });
  });

  app.post('/api/organizer/login', authLimiter, (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password) {
      res.status(400).json({ error: 'Please enter the organizer password.' });
      return;
    }

    const envPassword = getEnvOrganizerPassword();
    let valid = false;

    if (envPassword) {
      valid = constantTimeEqualStrings(password, envPassword);
    } else {
      const store = readStore();
      if (!store.organizerPasswordHash) {
        res.status(409).json({
          error: 'No organizer password has been set up yet. Please complete first-time setup.',
        });
        return;
      }
      valid = verifySecret(password, store.organizerPasswordHash);
    }

    if (!valid) {
      res.status(401).json({ error: 'Incorrect organizer password. Please try again.' });
      return;
    }

    const token = issueOrganizerToken();
    res.json({ token });
  });

  // =========================================================================
  // PROTECTED ORGANIZER DASHBOARD ROUTES
  // =========================================================================

  app.get('/api/organizer/dashboard', requireOrganizer, (_req, res) => {
    const store = readStore();
    // Never return raw secret hashes or secret match mappings to the dashboard UI
    const participants = store.participants.map((p) => ({
      id: p.id,
      fullName: p.fullName,
      giftHint: p.giftHint,
      registeredAt: p.registeredAt,
      addedByOrganizer: p.addedByOrganizer,
    }));

    const assignedCount = Object.keys(store.draw.assignments).length;

    res.json({
      settings: store.settings,
      participants,
      exclusions: store.exclusions,
      announcements: store.announcements,
      draw: {
        completed: store.draw.completed,
        completedAt: store.draw.completedAt,
        matchedCount: assignedCount,
      },
      authMode: getEnvOrganizerPassword() ? 'env' : 'claimed',
    });
  });

  app.post('/api/organizer/participants', requireOrganizer, (req, res) => {
    const store = readStore();
    if (store.draw.completed) {
      res.status(409).json({
        error: 'Cannot add participants while a draw is active. Reset the draw first.',
      });
      return;
    }

    const nameCheck = validateFullName(req.body?.fullName);
    if (!nameCheck.ok) {
      res.status(400).json({ error: nameCheck.error });
      return;
    }

    const fullName = nameCheck.value;
    const norm = normalizeName(fullName);
    const giftHint = validateGiftHint(req.body?.giftHint);

    if (store.participants.some((p) => p.normalizedName === norm)) {
      res.status(409).json({ error: `"${fullName}" is already registered.` });
      return;
    }

    const accessCode = generateAccessCode();
    const record = {
      id: crypto.randomUUID(),
      fullName,
      normalizedName: norm,
      giftHint,
      accessCodeHash: hashSecret(accessCode),
      registeredAt: new Date().toISOString(),
      addedByOrganizer: true,
    };

    store.participants.push(record);
    writeStore(store);

    res.status(201).json({
      participant: {
        id: record.id,
        fullName: record.fullName,
        giftHint: record.giftHint,
        registeredAt: record.registeredAt,
        addedByOrganizer: record.addedByOrganizer,
      },
      accessCode,
    });
  });

  app.post('/api/organizer/participants/:id/reset-code', requireOrganizer, (req, res) => {
    const store = readStore();
    const participant = store.participants.find((p) => p.id === req.params.id);
    if (!participant) {
      res.status(404).json({ error: 'Participant not found.' });
      return;
    }

    const newCode = generateAccessCode();
    participant.accessCodeHash = hashSecret(newCode);
    writeStore(store);

    res.json({
      participantId: participant.id,
      fullName: participant.fullName,
      accessCode: newCode,
    });
  });

  app.delete('/api/organizer/participants/:id', requireOrganizer, (req, res) => {
    const store = readStore();
    if (store.draw.completed) {
      res.status(409).json({
        error:
          'Cannot remove a participant after the draw is completed. Please reset the draw first.',
      });
      return;
    }

    const idx = store.participants.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Participant not found.' });
      return;
    }

    const [removed] = store.participants.splice(idx, 1);
    store.exclusions = store.exclusions.filter(
      (ex) => ex.participantAId !== removed.id && ex.participantBId !== removed.id
    );
    writeStore(store);

    res.json({ removedId: removed.id });
  });

  app.put('/api/organizer/settings', requireOrganizer, (req, res) => {
    const store = readStore();
    const body = req.body ?? {};

    const minBudget = Number(body.minBudget);
    const maxBudget = Number(body.maxBudget);

    if (!Number.isFinite(minBudget) || minBudget < 0 || minBudget > 1_000_000) {
      res.status(400).json({ error: 'Please enter a valid minimum gift budget.' });
      return;
    }
    if (!Number.isFinite(maxBudget) || maxBudget < minBudget || maxBudget > 1_000_000) {
      res.status(400).json({
        error: 'Maximum gift budget must be greater than or equal to the minimum budget.',
      });
      return;
    }

    const currencySymbol =
      typeof body.currencySymbol === 'string' && body.currencySymbol.trim().length > 0
        ? body.currencySymbol.trim().slice(0, 6)
        : store.settings.currencySymbol;

    const registrationDeadline =
      typeof body.registrationDeadline === 'string'
        ? body.registrationDeadline.trim().slice(0, 120)
        : store.settings.registrationDeadline;

    const eventDate =
      typeof body.eventDate === 'string'
        ? body.eventDate.trim().slice(0, 120)
        : store.settings.eventDate;

    const eventVenue =
      typeof body.eventVenue === 'string'
        ? body.eventVenue.trim().slice(0, 160)
        : store.settings.eventVenue;

    const eventInstructions =
      typeof body.eventInstructions === 'string'
        ? body.eventInstructions.trim().slice(0, 600)
        : store.settings.eventInstructions;

    const registrationOpen =
      typeof body.registrationOpen === 'boolean'
        ? body.registrationOpen
        : store.settings.registrationOpen;

    store.settings = {
      minBudget: Math.round(minBudget),
      maxBudget: Math.round(maxBudget),
      currencySymbol,
      registrationOpen: store.draw.completed ? false : registrationOpen,
      registrationDeadline,
      eventDate,
      eventVenue,
      eventInstructions,
    };

    writeStore(store);
    res.json({ settings: store.settings });
  });

  app.post('/api/organizer/exclusions', requireOrganizer, (req, res) => {
    const store = readStore();
    if (store.draw.completed) {
      res.status(409).json({
        error: 'Cannot modify exclusions while a draw is active. Reset the draw first.',
      });
      return;
    }

    const participantAId = typeof req.body?.participantAId === 'string' ? req.body.participantAId : '';
    const participantBId = typeof req.body?.participantBId === 'string' ? req.body.participantBId : '';

    if (!participantAId || !participantBId || participantAId === participantBId) {
      res.status(400).json({ error: 'Please select two different volunteers.' });
      return;
    }

    const hasA = store.participants.some((p) => p.id === participantAId);
    const hasB = store.participants.some((p) => p.id === participantBId);
    if (!hasA || !hasB) {
      res.status(404).json({ error: 'One or both selected volunteers were not found.' });
      return;
    }

    const duplicate = store.exclusions.some(
      (ex) =>
        (ex.participantAId === participantAId && ex.participantBId === participantBId) ||
        (ex.participantAId === participantBId && ex.participantBId === participantAId)
    );
    if (duplicate) {
      res.status(409).json({ error: 'This exclusion pair already exists.' });
      return;
    }

    const record = {
      id: crypto.randomUUID(),
      participantAId,
      participantBId,
      createdAt: new Date().toISOString(),
    };
    store.exclusions.push(record);
    writeStore(store);

    res.status(201).json({ exclusion: record });
  });

  app.delete('/api/organizer/exclusions/:id', requireOrganizer, (req, res) => {
    const store = readStore();
    if (store.draw.completed) {
      res.status(409).json({
        error: 'Cannot modify exclusions while a draw is active. Reset the draw first.',
      });
      return;
    }

    const idx = store.exclusions.findIndex((ex) => ex.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Exclusion rule not found.' });
      return;
    }

    store.exclusions.splice(idx, 1);
    writeStore(store);
    res.json({ removedId: req.params.id });
  });

  app.post('/api/organizer/announcements', requireOrganizer, (req, res) => {
    const store = readStore();
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
    const message =
      typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 500) : '';

    if (title.length < 3 || message.length < 5) {
      res.status(400).json({
        error: 'Please enter both an announcement title and message.',
      });
      return;
    }

    const record = {
      id: crypto.randomUUID(),
      title,
      message,
      createdAt: new Date().toISOString(),
    };
    store.announcements.unshift(record);
    writeStore(store);

    res.status(201).json({ announcement: record });
  });

  app.delete('/api/organizer/announcements/:id', requireOrganizer, (req, res) => {
    const store = readStore();
    const idx = store.announcements.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Announcement not found.' });
      return;
    }
    store.announcements.splice(idx, 1);
    writeStore(store);
    res.json({ removedId: req.params.id });
  });

  app.post('/api/organizer/draw', requireOrganizer, (_req, res) => {
    const store = readStore();
    if (store.draw.completed) {
      res.status(409).json({
        error: 'The Secret Santa draw has already been completed. Reset the draw to run it again.',
      });
      return;
    }

    const participantIds = store.participants.map((p) => p.id);
    const result = generateSecretSantaMatches(participantIds, store.exclusions);

    if (!result.ok || !result.assignments) {
      res.status(400).json({ error: result.error || 'Could not complete the draw.' });
      return;
    }

    const now = new Date().toISOString();
    store.draw = {
      completed: true,
      completedAt: now,
      assignments: result.assignments,
    };
    // Automatically close registrations once the draw is locked in
    store.settings.registrationOpen = false;
    writeStore(store);

    res.json({
      draw: {
        completed: true,
        completedAt: now,
        matchedCount: participantIds.length,
      },
      settings: store.settings,
    });
  });

  app.post('/api/organizer/reset-draw', requireOrganizer, (req, res) => {
    const confirmText = typeof req.body?.confirm === 'string' ? req.body.confirm.trim() : '';
    if (confirmText !== 'RESET') {
      res.status(400).json({
        error: 'Confirmation required. Send confirm: "RESET" to reset the draw.',
      });
      return;
    }

    const store = readStore();
    store.draw = {
      completed: false,
      completedAt: null,
      assignments: {},
    };
    writeStore(store);

    res.json({
      draw: {
        completed: false,
        completedAt: null,
        matchedCount: 0,
      },
    });
  });

  app.get('/api/organizer/export', requireOrganizer, (_req, res) => {
    const store = readStore();
    const header = ['No.', 'Full Name', 'Gift Preference Hint', 'Registered At', 'Source'];
    const rows = store.participants.map((p, i) => [
      String(i + 1),
      escapeCsvCell(p.fullName),
      escapeCsvCell(p.giftHint || ''),
      escapeCsvCell(p.registeredAt),
      p.addedByOrganizer ? 'Added by Organizer' : 'Self Registered',
    ]);

    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="ashayam-secret-santa-2026-participants.csv"'
    );
    res.send(csv);
  });

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // =========================================================================
  // FRONTEND SERVING (Vite dev middleware or built dist/)
  // =========================================================================

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ashayam Secret Santa 2026 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal error starting server:', err);
  process.exit(1);
});
