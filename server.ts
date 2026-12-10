import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const IS_VERCEL = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);

const DATA_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'muslima-invite-data')
  : path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const SUBMISSIONS_FILE = path.join(DATA_DIR, 'submissions.json');

fs.mkdirSync(UPLOADS_DIR, { recursive: true, mode: 0o700 });

// Ephemeral fallback signing key when SESSION_SECRET is not provided in env
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Salted scrypt verifier for default passcode (never stores plaintext in source)
const DEFAULT_PASSWORD_HASH =
  '5a5194aba36d0bfa571a48a241a7ce14:623d8a6dfd5fd0ba65e59ffb7fc740305dd4623e808891a4badabccf076a46b2956d9f7938f91591686f75f8071ffe56188e4c3b8773c932e96aedf07397ad80';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

interface SessionRecord {
  participant: string;
  expiresAt: number;
}

interface RateLimitRecord {
  failures: number;
  windowStart: number;
  blockedUntil: number;
}

export interface StoredSubmission {
  submissionId: string;
  participant: string;
  venue: {
    id: string;
    name: string;
    address: string;
    isCustom: boolean;
    customNote?: string;
    mapUrl?: string;
  };
  date: string;
  formattedDate: string;
  time: string;
  outfit: {
    styleId: string;
    styleName: string;
    colorId: string;
    colorName: string;
    customColor?: string;
    note?: string;
    referenceImageId?: string | null;
  };
  personalNote?: string;
  submittedAt: string;
}

interface StoreState {
  activeSubmission: StoredSubmission | null;
  processedIds: Record<string, StoredSubmission>;
  uploads: Record<string, { filename: string; mimeType: string; sizeBytes: number; createdAt: string }>;
}

const revokedSessions = new Set<string>();
const loginRateLimits = new Map<string, RateLimitRecord>();
const inFlightSubmissions = new Set<string>();

const MAX_FAILED_ATTEMPTS = 5;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const BLOCK_DURATION_MS = 15 * 60 * 1000;

function readStore(): StoreState {
  try {
    if (!fs.existsSync(SUBMISSIONS_FILE)) {
      return { activeSubmission: null, processedIds: {}, uploads: {} };
    }
    const raw = fs.readFileSync(SUBMISSIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreState>;
    return {
      activeSubmission: parsed.activeSubmission ?? null,
      processedIds: parsed.processedIds ?? {},
      uploads: parsed.uploads ?? {},
    };
  } catch {
    return { activeSubmission: null, processedIds: {}, uploads: {} };
  }
}

function writeStore(state: StoreState): void {
  const tempPath = `${SUBMISSIONS_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), { mode: 0o600 });
  fs.renameSync(tempPath, SUBMISSIONS_FILE);
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyPassword(inputPassword: string): boolean {
  const envPass = process.env.INVITE_PASSWORD?.trim();
  if (envPass) {
    return safeEqualStrings(inputPassword, envPass);
  }
  const [salt, storedHex] = DEFAULT_PASSWORD_HASH.split(':');
  if (!salt || !storedHex) return false;
  const derived = crypto.scryptSync(inputPassword, salt, 64);
  const storedBuf = Buffer.from(storedHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function verifyAccessKey(providedKey: string | undefined): boolean {
  const requiredKey = process.env.INVITE_ACCESS_KEY?.trim();
  if (!requiredKey) return true;
  if (!providedKey) return false;
  return safeEqualStrings(providedKey.trim(), requiredKey);
}

function createSignedToken(_participant: string): string {
  const sessionId = crypto.randomUUID();
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = `${sessionId}.${expiresAt}`;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifyBearerToken(authHeader: string | undefined): SessionRecord | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [sessionId, expiresStr, sig] = parts;
  if (!UUID_REGEX.test(sessionId)) return null;
  if (revokedSessions.has(sessionId)) return null;
  const expiresAt = Number(expiresStr);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    return null;
  }
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${sessionId}.${expiresStr}`)
    .digest('hex');
  if (!safeEqualStrings(sig, expectedSig)) return null;
  return { participant: 'Muslima', expiresAt };
}

function extractSessionId(authHeader: string | undefined): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const parts = authHeader.slice(7).trim().split('.');
  return parts.length === 3 && UUID_REGEX.test(parts[0]) ? parts[0] : null;
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const session = verifyBearerToken(req.headers.authorization);
  if (!session) {
    res.status(401).json({
      error: 'Sessiya muddati tugagan yoki tizimga kirilmagan. Iltimos, qaytadan kiring.',
    });
    return;
  }
  next();
}

function getClientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(clientKey: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const existing = loginRateLimits.get(clientKey);
  if (!existing) return { allowed: true, retryAfterSeconds: 0 };

  if (existing.blockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((existing.blockedUntil - now) / 1000),
    };
  }

  if (now - existing.windowStart > RATE_WINDOW_MS) {
    loginRateLimits.delete(clientKey);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

function recordFailedAttempt(clientKey: string): { blocked: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const existing = loginRateLimits.get(clientKey);
  if (!existing || now - existing.windowStart > RATE_WINDOW_MS) {
    loginRateLimits.set(clientKey, { failures: 1, windowStart: now, blockedUntil: 0 });
    return { blocked: false, retryAfterSeconds: 0 };
  }
  existing.failures += 1;
  if (existing.failures >= MAX_FAILED_ATTEMPTS) {
    existing.blockedUntil = now + BLOCK_DURATION_MS;
    return {
      blocked: true,
      retryAfterSeconds: Math.ceil(BLOCK_DURATION_MS / 1000),
    };
  }
  return { blocked: false, retryAfterSeconds: 0 };
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

function escapeTelegramHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function detectImageType(buffer: Buffer): { mimeType: string; ext: string } | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: '.jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: '.png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: '.webp' };
  }
  return null;
}

function getTashkentTodayIso(): string {
  const now = new Date();
  const tashkentMs = now.getTime() + 5 * 60 * 60 * 1000;
  const tDate = new Date(tashkentMs);
  const y = tDate.getUTCFullYear();
  const m = String(tDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(tDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isValidCalendarDate(dateStr: string): boolean {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function formatUzbekDate(dateStr: string): string {
  const months = [
    'yanvar',
    'fevral',
    'mart',
    'aprel',
    'may',
    'iyun',
    'iyul',
    'avgust',
    'sentabr',
    'oktabr',
    'noyabr',
    'dekabr',
  ];
  const weekdays = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${y}-yil ${d}-${months[m - 1]}, ${weekdays[dt.getUTCDay()]}`;
}

function resolveUploadPath(filename: string): string | null {
  const candidate = path.resolve(UPLOADS_DIR, filename);
  if (!candidate.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return candidate;
}

function deleteUploadFile(imageId: string, store: StoreState): void {
  const record = store.uploads[imageId];
  if (!record) return;
  const safePath = resolveUploadPath(record.filename);
  if (safePath && fs.existsSync(safePath)) {
    try {
      fs.unlinkSync(safePath);
    } catch {
      // ignore cleanup error
    }
  }
  delete store.uploads[imageId];
}

function createExpressApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  });

  // Raw image upload route before express.json()
  app.post(
    '/api/outfit-reference',
    requireAuth,
    express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '4mb' }),
    (req: Request, res: Response) => {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Rasm fayli yuborilmadi yoki hajmi noto‘g‘ri.' });
        return;
      }
      if (req.body.length > 4 * 1024 * 1024) {
        res.status(413).json({ error: 'Rasm hajmi 4 MB dan oshmasligi kerak.' });
        return;
      }
      const detected = detectImageType(req.body);
      if (!detected) {
        res.status(400).json({ error: 'Faqat haqiqiy JPEG, PNG yoki WebP rasmlarga ruxsat beriladi.' });
        return;
      }

      const imageId = crypto.randomUUID();
      const filename = `${imageId}${detected.ext}`;
      const safePath = resolveUploadPath(filename);
      if (!safePath) {
        res.status(400).json({ error: 'Fayl yo‘li xavfsiz emas.' });
        return;
      }

      fs.writeFileSync(safePath, req.body, { mode: 0o600 });
      const store = readStore();
      store.uploads[imageId] = {
        filename,
        mimeType: detected.mimeType,
        sizeBytes: req.body.length,
        createdAt: new Date().toISOString(),
      };
      writeStore(store);

      res.status(201).json({
        imageId,
        mimeType: detected.mimeType,
        sizeBytes: req.body.length,
      });
    },
  );

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/invite/config', (_req, res) => {
    res.json({
      accessKeyRequired: Boolean(process.env.INVITE_ACCESS_KEY?.trim()),
    });
  });

  app.post('/api/invite/verify', (req, res) => {
    const clientKey = getClientKey(req);
    const limitStatus = checkRateLimit(clientKey);
    if (!limitStatus.allowed) {
      res.status(429).json({
        error: `Juda ko‘p urinish. Iltimos, ${Math.ceil(limitStatus.retryAfterSeconds / 60)} daqiqadan so‘ng qayta urinib ko‘ring.`,
        retryAfterSeconds: limitStatus.retryAfterSeconds,
      });
      return;
    }

    const accessKey = sanitizeText(req.body?.accessKey, 128);
    if (!verifyAccessKey(accessKey)) {
      recordFailedAttempt(clientKey);
      res.status(403).json({ error: 'Maxfiy taklif kaliti noto‘g‘ri.' });
      return;
    }

    res.json({ valid: true });
  });

  app.post('/api/auth/login', (req, res) => {
    const clientKey = getClientKey(req);
    const limitStatus = checkRateLimit(clientKey);
    if (!limitStatus.allowed) {
      res.status(429).json({
        error: `Juda ko‘p noto‘g‘ri urinish. Iltimos, ${Math.ceil(limitStatus.retryAfterSeconds / 60)} daqiqadan so‘ng qayta urinib ko‘ring.`,
        retryAfterSeconds: limitStatus.retryAfterSeconds,
      });
      return;
    }

    const username = sanitizeText(req.body?.username, 64).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const accessKey = sanitizeText(req.body?.accessKey, 128);

    if (!verifyAccessKey(accessKey)) {
      const fail = recordFailedAttempt(clientKey);
      res.status(fail.blocked ? 429 : 403).json({
        error: fail.blocked
          ? 'Juda ko‘p noto‘g‘ri urinish. Birozdan so‘ng qayta urinib ko‘ring.'
          : 'Shaxsiy taklifnoma kaliti tasdiqlanmadi.',
      });
      return;
    }

    const expectedUser = (process.env.INVITE_USERNAME?.trim() || 'muslima').toLowerCase();
    const userOk = safeEqualStrings(username, expectedUser);
    const passOk = password.length > 0 && password.length <= 128 && verifyPassword(password);

    if (!userOk || !passOk) {
      const fail = recordFailedAttempt(clientKey);
      res.status(fail.blocked ? 429 : 401).json({
        error: fail.blocked
          ? 'Juda ko‘p noto‘g‘ri urinish. 15 daqiqadan so‘ng qayta urinib ko‘ring.'
          : 'Login yoki parol noto‘g‘ri. Iltimos, tekshirib qaytadan kiriting.',
      });
      return;
    }

    loginRateLimits.delete(clientKey);
    const token = createSignedToken('Muslima');
    res.json({
      token,
      participant: 'Muslima',
    });
  });

  app.get('/api/auth/session', requireAuth, (_req, res) => {
    res.json({ authenticated: true, participant: 'Muslima' });
  });

  app.post('/api/auth/logout', (req, res) => {
    const sessionId = extractSessionId(req.headers.authorization);
    if (sessionId) {
      revokedSessions.add(sessionId);
    }
    res.json({ ok: true });
  });

  app.get('/api/outfit-reference/:id', requireAuth, (req, res) => {
    const imageId = String(req.params.id ?? '');
    if (!UUID_REGEX.test(imageId)) {
      res.status(400).json({ error: 'Noto‘g‘ri rasm identifikatori.' });
      return;
    }
    const store = readStore();
    const record = store.uploads[imageId];
    if (!record) {
      res.status(404).json({ error: 'Rasm topilmadi.' });
      return;
    }
    const safePath = resolveUploadPath(record.filename);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Rasm fayli mavjud emas.' });
      return;
    }
    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('Content-Disposition', 'inline');
    res.sendFile(safePath);
  });

  app.delete('/api/outfit-reference/:id', requireAuth, (req, res) => {
    const imageId = String(req.params.id ?? '');
    if (!UUID_REGEX.test(imageId)) {
      res.status(400).json({ error: 'Noto‘g‘ri rasm identifikatori.' });
      return;
    }
    const store = readStore();
    deleteUploadFile(imageId, store);
    writeStore(store);
    res.json({ ok: true });
  });

  app.get('/api/invitation/status', requireAuth, (_req, res) => {
    const store = readStore();
    res.json({
      submission: store.activeSubmission,
    });
  });

  app.post('/api/invitation/confirm', requireAuth, async (req, res) => {
    const body = req.body;
    const submissionId = sanitizeText(body?.submissionId, 64);
    if (!UUID_REGEX.test(submissionId)) {
      res.status(400).json({ error: 'Yuborish identifikatori noto‘g‘ri.' });
      return;
    }

    const storeSnapshot = readStore();
    if (storeSnapshot.processedIds[submissionId]) {
      res.json({
        ok: true,
        alreadySubmitted: true,
        submission: storeSnapshot.processedIds[submissionId],
      });
      return;
    }
    if (storeSnapshot.activeSubmission) {
      res.json({
        ok: true,
        alreadySubmitted: true,
        submission: storeSnapshot.activeSubmission,
      });
      return;
    }

    if (inFlightSubmissions.has(submissionId)) {
      res.status(409).json({ error: 'So‘rov hozir yuborilmoqda, iltimos biroz kuting.' });
      return;
    }

    // Validate venue
    const venueName = sanitizeText(body?.venue?.name, 120);
    const venueAddress = sanitizeText(body?.venue?.address, 240);
    const venueId = sanitizeText(body?.venue?.id, 64) || 'custom';
    const isCustomVenue = Boolean(body?.venue?.isCustom);
    const customVenueNote = sanitizeText(body?.venue?.customNote, 300);
    const rawMapUrl = sanitizeText(body?.venue?.mapUrl, 400);
    const mapUrl =
      rawMapUrl && /^https:\/\/(www\.)?google\.[a-z.]+\/maps/i.test(rawMapUrl) ? rawMapUrl : undefined;

    if (!venueName || !venueAddress) {
      res.status(400).json({ error: 'Uchrashuv joyi va manzili kiritilishi shart.' });
      return;
    }

    // Validate date & time
    const dateStr = sanitizeText(body?.date, 16);
    const timeStr = sanitizeText(body?.time, 10);
    if (!isValidCalendarDate(dateStr)) {
      res.status(400).json({ error: 'Tanlangan sana formati noto‘g‘ri.' });
      return;
    }
    const todayTashkent = getTashkentTodayIso();
    if (dateStr < todayTashkent) {
      res.status(400).json({ error: 'Faqat kelajakdagi yoki bugungi sanani tanlash mumkin.' });
      return;
    }
    if (!TIME_REGEX.test(timeStr)) {
      res.status(400).json({ error: 'Uchrashuv vaqti noto‘g‘ri formatda (SS:DD).' });
      return;
    }

    // Validate outfit
    const styleId = sanitizeText(body?.outfit?.styleId, 64);
    const styleName = sanitizeText(body?.outfit?.styleName, 80);
    const colorId = sanitizeText(body?.outfit?.colorId, 64);
    const colorName = sanitizeText(body?.outfit?.colorName, 80);
    const customColor = sanitizeText(body?.outfit?.customColor, 80);
    const outfitNote = sanitizeText(body?.outfit?.note, 400);
    const rawRefImageId = body?.outfit?.referenceImageId;
    const referenceImageId =
      typeof rawRefImageId === 'string' && UUID_REGEX.test(rawRefImageId) ? rawRefImageId : null;

    if (!styleId || !styleName || !colorId || !colorName) {
      res.status(400).json({ error: 'Obraz uslubi va rangi tanlanishi shart.' });
      return;
    }

    const personalNote = sanitizeText(body?.personalNote, 500);
    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

    if (!botToken || !chatId) {
      res.status(503).json({
        error:
          'Telegram bot sozlamalari (TELEGRAM_BOT_TOKEN va TELEGRAM_CHAT_ID) serverda kiritilmagan. Administrator bilan bog‘laning.',
      });
      return;
    }

    inFlightSubmissions.add(submissionId);
    try {
      const formattedDate = formatUzbekDate(dateStr);
      const displayColor = customColor ? `${colorName} (${customColor})` : colorName;

      const lines = [
        '❄️ <b>MUSLIMA — YANGI YIL TAKLIFI 2027</b>',
        '',
        `👤 <b>Ishtirokchi:</b> Muslima`,
        `📍 <b>Joy:</b> ${escapeTelegramHtml(venueName)}`,
        `🗺 <b>Manzil:</b> ${escapeTelegramHtml(venueAddress)}`,
        ...(customVenueNote ? [`📝 <b>Joy bo‘yicha izoh:</b> ${escapeTelegramHtml(customVenueNote)}`] : []),
        `📅 <b>Sana:</b> ${escapeTelegramHtml(formattedDate)}`,
        `🕰 <b>Vaqt:</b> ${escapeTelegramHtml(timeStr)}`,
        `✨ <b>Obraz uslubi:</b> ${escapeTelegramHtml(styleName)}`,
        `🎨 <b>Rang:</b> ${escapeTelegramHtml(displayColor)}`,
        ...(outfitNote ? [`👗 <b>Obraz bo‘yicha izoh:</b> ${escapeTelegramHtml(outfitNote)}`] : []),
        ...(personalNote ? [`💌 <b>Shaxsiy xabar:</b> ${escapeTelegramHtml(personalNote)}`] : []),
        ...(mapUrl ? [`🔗 <a href="${escapeTelegramHtml(mapUrl)}">Xaritada ko‘rish</a>`] : []),
        '',
        `🆔 <code>${escapeTelegramHtml(submissionId)}</code>`,
      ];

      const tgResponse = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: lines.join('\n'),
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      });

      const tgData = (await tgResponse.json().catch(() => null)) as { ok?: boolean } | null;
      if (!tgResponse.ok || !tgData?.ok) {
        console.error(`Telegram sendMessage failed with HTTP ${tgResponse.status}`);
        res.status(502).json({
          error:
            'Telegramga xabar yuborib bo‘lmadi. Iltimos, birozdan so‘ng qayta urinib ko‘ring.',
        });
        return;
      }

      // Send uploaded outfit photo if present
      if (referenceImageId) {
        const latestStore = readStore();
        const uploadMeta = latestStore.uploads[referenceImageId];
        if (uploadMeta) {
          const safePhotoPath = resolveUploadPath(uploadMeta.filename);
          if (safePhotoPath && fs.existsSync(safePhotoPath)) {
            try {
              const photoBuffer = fs.readFileSync(safePhotoPath);
              const form = new FormData();
              form.append('chat_id', chatId);
              form.append('caption', `Muslima yuborgan obraz namunasi (${styleName})`);
              form.append('photo', new Blob([photoBuffer], { type: uploadMeta.mimeType }), uploadMeta.filename);
              await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
                method: 'POST',
                body: form,
              });
            } catch {
              // Message already delivered; do not fail confirmation on secondary photo forwarding
            }
          }
        }
      }

      const confirmedSubmission: StoredSubmission = {
        submissionId,
        participant: 'Muslima',
        venue: {
          id: venueId,
          name: venueName,
          address: venueAddress,
          isCustom: isCustomVenue,
          ...(customVenueNote ? { customNote: customVenueNote } : {}),
          ...(mapUrl ? { mapUrl } : {}),
        },
        date: dateStr,
        formattedDate,
        time: timeStr,
        outfit: {
          styleId,
          styleName,
          colorId,
          colorName,
          ...(customColor ? { customColor } : {}),
          ...(outfitNote ? { note: outfitNote } : {}),
          referenceImageId,
        },
        ...(personalNote ? { personalNote } : {}),
        submittedAt: new Date().toISOString(),
      };

      const nextStore = readStore();
      nextStore.activeSubmission = confirmedSubmission;
      nextStore.processedIds[submissionId] = confirmedSubmission;
      writeStore(nextStore);

      res.json({
        ok: true,
        alreadySubmitted: false,
        submission: confirmedSubmission,
      });
    } catch {
      console.error('Telegram API request threw an unexpected network error');
      res.status(502).json({
        error: 'Tarmoq xatoligi yuz berdi. Iltimos, internetingizni tekshirib qayta urinib ko‘ring.',
      });
    } finally {
      inFlightSubmissions.delete(submissionId);
    }
  });

  app.delete('/api/invitation/submission', requireAuth, (_req, res) => {
    const store = readStore();
    if (store.activeSubmission?.outfit.referenceImageId) {
      deleteUploadFile(store.activeSubmission.outfit.referenceImageId, store);
    }
    store.activeSubmission = null;
    store.processedIds = {};
    writeStore(store);
    res.json({ ok: true, deleted: true });
  });

  return app;
}

export const app = createExpressApp();

async function startStandaloneServer(): Promise<void> {
  if (!IS_PRODUCTION) {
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
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

if (!IS_VERCEL) {
  startStandaloneServer().catch((err) => {
    console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
    process.exit(1);
  });
}

export default app;
