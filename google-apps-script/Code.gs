/**
 * Ashayam Secret Santa 2026 — Optional Google Apps Script Backend (Google Sheets)
 *
 * Security design:
 * 1. Store ORGANIZER_PASSWORD in Script Properties (Project Settings -> Script Properties),
 *    never in frontend JavaScript.
 * 2. Participant access codes are stored as salted SHA-256 hashes in the "Participants" sheet.
 * 3. Assignments are stored in the private "Matches" sheet and only a single recipient is
 *    returned when a volunteer proves both their registered name and access code.
 * 4. All writes use LockService to prevent race conditions and duplicate registrations.
 */

const SHEET_PARTICIPANTS = 'Participants';
const SHEET_MATCHES = 'Matches';
const SHEET_EXCLUSIONS = 'Exclusions';
const SHEET_SETTINGS = 'Settings';
const SHEET_ANNOUNCEMENTS = 'Announcements';

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet(ss, SHEET_PARTICIPANTS, ['id', 'fullName', 'normalizedName', 'giftHint', 'codeSalt', 'codeHash', 'registeredAt', 'addedByOrganizer']);
  ensureSheet(ss, SHEET_MATCHES, ['giverId', 'recipientId', 'createdAt']);
  ensureSheet(ss, SHEET_EXCLUSIONS, ['id', 'participantAId', 'participantBId', 'createdAt']);
  ensureSheet(ss, SHEET_ANNOUNCEMENTS, ['id', 'title', 'message', 'createdAt']);
  const settings = ensureSheet(ss, SHEET_SETTINGS, ['key', 'value']);
  if (settings.getLastRow() === 1) {
    settings.getRange(2, 1, 9, 2).setValues([
      ['minBudget', '250'],
      ['maxBudget', '500'],
      ['currencySymbol', '₹'],
      ['registrationOpen', 'true'],
      ['registrationDeadline', 'December 20, 2026 at 6:00 PM'],
      ['eventDate', 'December 24, 2026 at 4:00 PM'],
      ['eventVenue', 'Ashayam Foundation Community Hall'],
      ['eventInstructions', "Wrap your gift nicely and attach only your recipient's name."],
      ['drawCompleted', 'false']
    ]);
  }
}

function ensureSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  return sheet;
}

function sha256Hex(input) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

function generateAccessCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let p1 = '', p2 = '';
  for (let i = 0; i < 4; i++) {
    p1 += chars.charAt(Math.floor(Math.random() * chars.length));
    p2 += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return 'ASH-' + p1 + '-' + p2;
}

function verifyOrganizerPassword(password) {
  const expected = PropertiesService.getScriptProperties().getProperty('ORGANIZER_PASSWORD');
  if (!expected || !password) return false;
  return sha256Hex(String(password).trim()) === sha256Hex(String(expected).trim());
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const action = String(body.action || '');

    if (action === 'publicConfig') {
      return jsonResponse(getPublicConfig());
    }
    if (action === 'register') {
      return jsonResponse(registerVolunteer(body.fullName, body.giftHint));
    }
    if (action === 'reveal') {
      return jsonResponse(revealVolunteerMatch(body.fullName, body.accessCode));
    }

    // All organizer actions require server-verified password in Script Properties
    if (!verifyOrganizerPassword(body.organizerPassword)) {
      return jsonResponse({ ok: false, error: 'Unauthorized organizer request.' });
    }

    if (action === 'runDraw') {
      return jsonResponse(runSecretSantaDraw());
    }
    if (action === 'resetDraw' && body.confirm === 'RESET') {
      return jsonResponse(resetSecretSantaDraw());
    }

    return jsonResponse({ ok: false, error: 'Unknown action.' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || 'Server error.' });
  } finally {
    lock.releaseLock();
  }
}

function getSettingsMap() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_SETTINGS);
  const rows = sheet.getDataRange().getValues();
  const map = {};
  for (let i = 1; i < rows.length; i++) {
    map[String(rows[i][0])] = String(rows[i][1]);
  }
  return map;
}

function setSetting(key, value) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_SETTINGS);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === key) {
      sheet.getRange(i + 1, 2).setValue(String(value));
      return;
    }
  }
  sheet.appendRow([key, String(value)]);
}

function getPublicConfig() {
  const settings = getSettingsMap();
  const pSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PARTICIPANTS);
  const count = Math.max(0, pSheet.getLastRow() - 1);
  return {
    ok: true,
    participantCount: count,
    drawCompleted: settings.drawCompleted === 'true',
    settings: settings
  };
}

function registerVolunteer(rawName, rawHint) {
  const settings = getSettingsMap();
  if (settings.drawCompleted === 'true' || settings.registrationOpen !== 'true') {
    return { ok: false, error: 'Registrations are currently closed.' };
  }
  const fullName = String(rawName || '').trim().replace(/\s+/g, ' ');
  if (fullName.length < 2 || fullName.length > 80) {
    return { ok: false, error: 'Please enter a valid full name.' };
  }
  const normalized = fullName.toLowerCase();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PARTICIPANTS);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][2]) === normalized) {
      return { ok: false, error: 'This name is already registered.' };
    }
  }
  const code = generateAccessCode();
  const salt = Utilities.getUuid();
  const hash = sha256Hex(salt + ':' + code);
  sheet.appendRow([
    Utilities.getUuid(),
    fullName,
    normalized,
    String(rawHint || '').trim().slice(0, 160),
    salt,
    hash,
    new Date().toISOString(),
    false
  ]);
  return { ok: true, fullName: fullName, accessCode: code };
}

function revealVolunteerMatch(rawName, rawCode) {
  const normalized = String(rawName || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const code = String(rawCode || '').trim().toUpperCase();
  const pSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PARTICIPANTS);
  const pRows = pSheet.getDataRange().getValues();

  let volunteer = null;
  const byId = {};
  for (let i = 1; i < pRows.length; i++) {
    const rec = { id: String(pRows[i][0]), fullName: String(pRows[i][1]), norm: String(pRows[i][2]), giftHint: String(pRows[i][3]), salt: String(pRows[i][4]), hash: String(pRows[i][5]) };
    byId[rec.id] = rec;
    if (rec.norm === normalized) volunteer = rec;
  }

  if (!volunteer || sha256Hex(volunteer.salt + ':' + code) !== volunteer.hash) {
    return { ok: false, error: 'Invalid name or secret access code.' };
  }

  const settings = getSettingsMap();
  if (settings.drawCompleted !== 'true') {
    return { ok: true, drawCompleted: false, fullName: volunteer.fullName, settings: settings };
  }

  const mSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_MATCHES);
  const mRows = mSheet.getDataRange().getValues();
  for (let j = 1; j < mRows.length; j++) {
    if (String(mRows[j][0]) === volunteer.id) {
      const recipient = byId[String(mRows[j][1])];
      if (!recipient) break;
      return {
        ok: true,
        drawCompleted: true,
        recipientName: recipient.fullName,
        recipientGiftHint: recipient.giftHint || null,
        settings: settings
      };
    }
  }
  return { ok: false, error: 'Assignment not found.' };
}

function runSecretSantaDraw() {
  const settings = getSettingsMap();
  if (settings.drawCompleted === 'true') {
    return { ok: false, error: 'Draw already completed. Reset first.' };
  }
  const pSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PARTICIPANTS);
  const pRows = pSheet.getDataRange().getValues();
  const ids = [];
  for (let i = 1; i < pRows.length; i++) ids.push(String(pRows[i][0]));
  if (ids.length < 2) return { ok: false, error: 'At least 2 volunteers required.' };

  const exSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_EXCLUSIONS);
  const exRows = exSheet.getDataRange().getValues();
  const forbidden = {};
  ids.forEach(function (id) { forbidden[id] = {}; forbidden[id][id] = true; });
  for (let k = 1; k < exRows.length; k++) {
    const a = String(exRows[k][1]), b = String(exRows[k][2]);
    if (forbidden[a] && forbidden[b]) { forbidden[a][b] = true; forbidden[b][a] = true; }
  }

  // Randomized backtracking derangement solver
  const order = ids.slice().sort(function () { return Math.random() - 0.5; });
  const assigned = {};
  const used = {};

  function solve(idx) {
    if (idx === order.length) return true;
    const giver = order[idx];
    const candidates = ids.filter(function (r) { return !used[r] && !forbidden[giver][r]; })
      .sort(function () { return Math.random() - 0.5; });
    for (let c = 0; c < candidates.length; c++) {
      const r = candidates[c];
      assigned[giver] = r;
      used[r] = true;
      if (solve(idx + 1)) return true;
      delete assigned[giver];
      delete used[r];
    }
    return false;
  }

  if (!solve(0)) {
    return { ok: false, error: 'No valid matching possible with current exclusions.' };
  }

  const mSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_MATCHES);
  if (mSheet.getLastRow() > 1) mSheet.deleteRows(2, mSheet.getLastRow() - 1);
  const now = new Date().toISOString();
  const rows = ids.map(function (giver) { return [giver, assigned[giver], now]; });
  mSheet.getRange(2, 1, rows.length, 3).setValues(rows);
  setSetting('drawCompleted', 'true');
  setSetting('registrationOpen', 'false');
  return { ok: true, matchedCount: ids.length };
}

function resetSecretSantaDraw() {
  const mSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_MATCHES);
  if (mSheet.getLastRow() > 1) mSheet.deleteRows(2, mSheet.getLastRow() - 1);
  setSetting('drawCompleted', 'false');
  return { ok: true };
}
