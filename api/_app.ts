import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

export const IS_PRODUCTION = process.env.NODE_ENV === 'production';
export const IS_VERCEL = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);

const DATA_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'muslima-invite-data')
  : path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const SUBMISSIONS_FILE = path.join(DATA_DIR, 'submissions.json');

function ensureStorageDirs(): void {
  try {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true, mode: 0o700 });
  } catch (err) {
    console.error('[api] Failed to prepare storage directory:', {
      dataDir: DATA_DIR,
      message: err instanceof Error ? err.message : String(err),
    });
  }
}

ensureStorageDirs();

function normalizeEnvSecret(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let val = raw.trim();
  if (
    val.length >= 2 &&
    ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'")))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val || undefined;
}

// Ephemeral fallback signing key when SESSION_SECRET is not provided in env
const CONFIGURED_SESSION_SECRET = normalizeEnvSecret(process.env.SESSION_SECRET);
const SESSION_SECRET = CONFIGURED_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

if (IS_VERCEL && !CONFIGURED_SESSION_SECRET) {
  console.warn(
    '[auth] SESSION_SECRET is not configured in Vercel Environment Variables; sessions may not persist across serverless cold starts.',
  );
}

console.info('[api] Runtime environment check:', {
  runtime: IS_VERCEL ? 'vercel' : 'standalone',
  nodeEnv: process.env.NODE_ENV || 'development',
  hasSessionSecret: Boolean(CONFIGURED_SESSION_SECRET),
  hasInviteUsername: Boolean(normalizeEnvSecret(process.env.INVITE_USERNAME)),
  hasInvitePassword: Boolean(normalizeEnvSecret(process.env.INVITE_PASSWORD)),
  hasInviteAccessKey: Boolean(normalizeEnvSecret(process.env.INVITE_ACCESS_KEY)),
  hasTelegramBotToken: Boolean(normalizeEnvSecret(process.env.TELEGRAM_BOT_TOKEN)),
  hasTelegramChatId: Boolean(normalizeEnvSecret(process.env.TELEGRAM_CHAT_ID)),
});

// Salted scrypt verifier for default passcode (never stores plaintext in source)
const DEFAULT_PASSWORD_HASH =
  '5a5194aba36d0bfa571a48a241a7ce14:623d8a6dfd5fd0ba65e59ffb7fc740305dd4623e808891a4badabccf076a46b2956d9f7938f91591686f75f8071ffe56188e4c3b8773c932e96aedf07397ad80';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const SESSION_COOKIE_NAME = 'muslima_invite_sid';

interface SessionRecord {
  sessionId: string;
  participant: string;
  expiresAt: number;
}

interface AuthenticatedRequest extends Request {
  session?: SessionRecord;
}

interface RateLimitRecord {
  failures: number;
  windowStart: number;
  blockedUntil: number;
}

export type DraftStep =
  | 'letter'
  | 'location'
  | 'datetime'
  | 'outfit'
  | 'outfitMessage'
  | 'review';

export interface SessionDraft {
  venue: {
    id: string;
    name: string;
    address: string;
    isCustom: boolean;
    customNote?: string;
    mapUrl?: string;
  } | null;
  date: string | null;
  time: string | null;
  outfit: {
    styleId: string;
    styleName: string;
    colorId: string;
    colorName: string;
    customColor?: string;
    note?: string;
    referenceImageId?: string | null;
  } | null;
  personalNote: string;
  currentStep?: DraftStep;
}

export interface VisitorSessionState {
  sessionId: string;
  createdAt: string;
  updatedAt: string;
  draft: SessionDraft;
  submissionId: string | null;
}

export interface StoredSubmission {
  submissionId: string;
  sessionId?: string;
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

interface UploadRecord {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  sessionId?: string;
}

interface StoreState {
  sessions: Record<string, VisitorSessionState>;
  submissions: Record<string, StoredSubmission>;
  processedIds: Record<string, StoredSubmission>;
  uploads: Record<string, UploadRecord>;
  activeSubmission?: StoredSubmission | null;
}

const revokedSessions = new Set<string>();
const loginRateLimits = new Map<string, RateLimitRecord>();
const inFlightSubmissions = new Set<string>();

const MAX_FAILED_ATTEMPTS = 5;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const BLOCK_DURATION_MS = 15 * 60 * 1000;
const ALLOWED_DRAFT_STEPS = new Set<DraftStep>([
  'letter',
  'location',
  'datetime',
  'outfit',
  'outfitMessage',
  'review',
]);

function createEmptyDraft(): SessionDraft {
  return {
    venue: null,
    date: null,
    time: null,
    outfit: null,
    personalNote: '',
  };
}

function readStore(): StoreState {
  try {
    if (!fs.existsSync(SUBMISSIONS_FILE)) {
      return { sessions: {}, submissions: {}, processedIds: {}, uploads: {} };
    }
    const raw = fs.readFileSync(SUBMISSIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreState>;
    const processedIds = parsed.processedIds ?? {};
    const submissions: Record<string, StoredSubmission> = {
      ...processedIds,
      ...(parsed.submissions ?? {}),
    };
    if (parsed.activeSubmission?.submissionId && !submissions[parsed.activeSubmission.submissionId]) {
      submissions[parsed.activeSubmission.submissionId] = parsed.activeSubmission;
    }
    return {
      sessions: parsed.sessions ?? {},
      submissions,
      processedIds,
      uploads: parsed.uploads ?? {},
    };
  } catch (err) {
    console.error('[store] Failed to read store file:', err instanceof Error ? err.message : String(err));
    return { sessions: {}, submissions: {}, processedIds: {}, uploads: {} };
  }
}

function writeStore(state: StoreState): void {
  ensureStorageDirs();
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
  const envPass = normalizeEnvSecret(process.env.INVITE_PASSWORD);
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
  const requiredKey = normalizeEnvSecret(process.env.INVITE_ACCESS_KEY);
  if (!requiredKey) return true;
  if (!providedKey) return false;
  return safeEqualStrings(providedKey.trim(), requiredKey);
}

function createSignedToken(_participant: string): { token: string; sessionId: string } {
  const sessionId = crypto.randomUUID();
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = `${sessionId}.${expiresAt}`;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return { token: `${payload}.${sig}`, sessionId };
}

function verifyRawToken(rawToken: string | undefined): SessionRecord | null {
  if (!rawToken) return null;
  const token = rawToken.trim();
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
  return { sessionId, participant: 'Muslima', expiresAt };
}

function parseCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const segments = cookieHeader.split(';');
  for (const segment of segments) {
    const eqIndex = segment.indexOf('=');
    if (eqIndex === -1) continue;
    const key = segment.slice(0, eqIndex).trim();
    if (key === name) {
      try {
        return decodeURIComponent(segment.slice(eqIndex + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function isSameOriginOrCustomHeader(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const rawHost = req.headers['x-forwarded-host'] || req.headers.host;
  const host = typeof rawHost === 'string' ? rawHost.split(',')[0]?.trim() : '';
  if (typeof origin === 'string' && host) {
    try {
      return new URL(origin).host.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  }
  return false;
}

function extractRequestAuth(req: Request): {
  session: SessionRecord | null;
  token: string | null;
  source: 'bearer' | 'cookie' | null;
} {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    const session = verifyRawToken(bearerToken);
    return {
      session,
      token: session ? bearerToken : null,
      source: session ? 'bearer' : null,
    };
  }

  const cookieToken = parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
  if (cookieToken) {
    const session = verifyRawToken(cookieToken);
    return {
      session,
      token: session ? cookieToken : null,
      source: session ? 'cookie' : null,
    };
  }

  return { session: null, token: null, source: null };
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  return req.secure || forwardedProto === 'https' || IS_VERCEL;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    ...(isHttps ? ['SameSite=None', 'Secure', 'Partitioned'] : ['SameSite=Lax']),
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    ...(isHttps ? ['SameSite=None', 'Secure', 'Partitioned'] : ['SameSite=Lax']),
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractSessionIdFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const parts = authHeader.slice(7).trim().split('.');
    if (parts.length === 3 && UUID_REGEX.test(parts[0])) return parts[0];
  }
  const cookieToken = parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
  if (cookieToken) {
    const parts = cookieToken.trim().split('.');
    if (parts.length === 3 && UUID_REGEX.test(parts[0])) return parts[0];
  }
  return null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const { session, source } = extractRequestAuth(req);
  if (!session) {
    console.warn(`[auth] Unauthorized request: ${req.method} ${req.originalUrl || req.url}`);
    res.status(401).json({
      error: 'Sessiya muddati tugagan yoki tizimga kirilmagan. Iltimos, qaytadan kiring.',
    });
    return;
  }
  const isMutation = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
  if (source === 'cookie' && isMutation && !isSameOriginOrCustomHeader(req)) {
    console.warn(`[auth] CSRF check failed for cookie mutation: ${req.method} ${req.originalUrl || req.url}`);
    res.status(403).json({
      error: 'Xavfsizlik tekshiruvidan o‘tmadi. Iltimos, sahifani yangilang.',
    });
    return;
  }
  req.session = session;
  next();
}

function getClientKey(req: Request): string {
  const forwardedFor = req.headers['x-forwarded-for'];
  const forwardedIp =
    typeof forwardedFor === 'string' ? forwardedFor.split(',')[0]?.trim() : undefined;
  const realIp = typeof req.headers['x-real-ip'] === 'string' ? req.headers['x-real-ip'].trim() : undefined;
  return req.ip || forwardedIp || realIp || req.socket?.remoteAddress || 'unknown';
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
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: '.jpg' };
  }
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

export function createApiApp() {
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

  // Preserve pre-parsed req.body when running behind serverless wrappers
  app.use((req, _res, next) => {
    const reqAny = req as Request & { _body?: boolean };
    if (!reqAny._body && req.body !== undefined) {
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      const isJsonContent = contentType.includes('application/json') || contentType.includes('+json');
      if (Buffer.isBuffer(req.body)) {
        if (isJsonContent) {
          try {
            req.body = JSON.parse(req.body.toString('utf8'));
            reqAny._body = true;
          } catch {
            // ignore malformed JSON buffer
          }
        } else {
          reqAny._body = true;
        }
      } else if (typeof req.body === 'string' && isJsonContent) {
        try {
          req.body = JSON.parse(req.body);
          reqAny._body = true;
        } catch {
          // ignore malformed JSON string and let express.json handle stream if readable
        }
      } else if (typeof req.body === 'object' && req.body !== null) {
        reqAny._body = true;
      }
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Raw image upload route before express.json()
  app.post(
    '/api/outfit-reference',
    requireAuth,
    express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '4mb' }),
    (req: AuthenticatedRequest, res: Response) => {
      const sessionId = req.session!.sessionId;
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

      ensureStorageDirs();
      fs.writeFileSync(safePath, req.body, { mode: 0o600 });
      const store = readStore();
      store.uploads[imageId] = {
        filename,
        mimeType: detected.mimeType,
        sizeBytes: req.body.length,
        createdAt: new Date().toISOString(),
        sessionId,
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

  app.get('/api/invite/config', (req, res) => {
    const accessKeyRequired = Boolean(normalizeEnvSecret(process.env.INVITE_ACCESS_KEY));
    const { session, token } = extractRequestAuth(req);
    if (!session || !token) {
      res.json({
        accessKeyRequired,
        authenticated: false,
      });
      return;
    }

    const store = readStore();
    const sessionState = store.sessions[session.sessionId];
    const submission =
      sessionState?.submissionId && store.submissions[sessionState.submissionId]
        ? store.submissions[sessionState.submissionId]
        : null;

    res.json({
      accessKeyRequired,
      authenticated: true,
      token,
      sessionId: session.sessionId,
      participant: session.participant,
      draft: sessionState?.draft ?? createEmptyDraft(),
      submission,
    });
  });

  app.post('/api/invite/verify', (req, res) => {
    const clientKey = getClientKey(req);
    const limitStatus = checkRateLimit(clientKey);
    if (!limitStatus.allowed) {
      console.warn('[auth] Invite key verification rate-limited');
      res.status(429).json({
        error: `Juda ko‘p urinish. Iltimos, ${Math.ceil(limitStatus.retryAfterSeconds / 60)} daqiqadan so‘ng qayta urinib ko‘ring.`,
        retryAfterSeconds: limitStatus.retryAfterSeconds,
      });
      return;
    }

    const accessKey = sanitizeText(req.body?.accessKey, 128);
    if (!verifyAccessKey(accessKey)) {
      console.warn('[auth] Invite key verification failed: invalid_access_key');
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
      console.warn('[auth] Login blocked due to rate limit');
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
      console.warn('[auth] Login rejected: invalid_access_key');
      const fail = recordFailedAttempt(clientKey);
      res.status(fail.blocked ? 429 : 403).json({
        error: fail.blocked
          ? 'Juda ko‘p noto‘g‘ri urinish. Birozdan so‘ng qayta urinib ko‘ring.'
          : 'Shaxsiy taklifnoma kaliti tasdiqlanmadi.',
      });
      return;
    }

    const expectedUser = (normalizeEnvSecret(process.env.INVITE_USERNAME) || 'muslima').toLowerCase();
    const userOk = safeEqualStrings(username, expectedUser);
    const passOk = password.length > 0 && password.length <= 128 && verifyPassword(password);

    if (!userOk || !passOk) {
      console.warn('[auth] Login rejected:', { userOk, passOk });
      const fail = recordFailedAttempt(clientKey);
      res.status(fail.blocked ? 429 : 401).json({
        error: fail.blocked
          ? 'Juda ko‘p noto‘g‘ri urinish. 15 daqiqadan so‘ng qayta urinib ko‘ring.'
          : 'Login yoki parol noto‘g‘ri. Iltimos, tekshirib qaytadan kiriting.',
      });
      return;
    }

    loginRateLimits.delete(clientKey);
    const { token, sessionId } = createSignedToken('Muslima');
    const nowIso = new Date().toISOString();
    const emptyDraft = createEmptyDraft();
    const store = readStore();
    store.sessions[sessionId] = {
      sessionId,
      createdAt: nowIso,
      updatedAt: nowIso,
      draft: emptyDraft,
      submissionId: null,
    };
    writeStore(store);

    setSessionCookie(req, res, token);
    res.json({
      token,
      sessionId,
      participant: 'Muslima',
      draft: emptyDraft,
      submission: null,
    });
  });

  app.get('/api/auth/session', requireAuth, (req: AuthenticatedRequest, res) => {
    const session = req.session!;
    const store = readStore();
    const sessionState = store.sessions[session.sessionId];
    const submission =
      sessionState?.submissionId && store.submissions[sessionState.submissionId]
        ? store.submissions[sessionState.submissionId]
        : null;
    res.json({
      authenticated: true,
      sessionId: session.sessionId,
      participant: session.participant,
      draft: sessionState?.draft ?? createEmptyDraft(),
      submission,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const sessionId = extractSessionIdFromRequest(req);
    if (sessionId) {
      revokedSessions.add(sessionId);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/outfit-reference/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const sessionId = req.session!.sessionId;
    const imageId = String(req.params.id ?? '');
    if (!UUID_REGEX.test(imageId)) {
      res.status(400).json({ error: 'Noto‘g‘ri rasm identifikatori.' });
      return;
    }
    const store = readStore();
    const record = store.uploads[imageId];
    if (!record || record.sessionId !== sessionId) {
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

  app.delete('/api/outfit-reference/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const sessionId = req.session!.sessionId;
    const imageId = String(req.params.id ?? '');
    if (!UUID_REGEX.test(imageId)) {
      res.status(400).json({ error: 'Noto‘g‘ri rasm identifikatori.' });
      return;
    }
    const store = readStore();
    const record = store.uploads[imageId];
    if (!record || record.sessionId !== sessionId) {
      res.status(404).json({ error: 'Rasm topilmadi.' });
      return;
    }
    deleteUploadFile(imageId, store);
    writeStore(store);
    res.json({ ok: true });
  });

  app.get('/api/invitation/status', requireAuth, (req: AuthenticatedRequest, res) => {
    const sessionId = req.session!.sessionId;
    const store = readStore();
    const sessionState = store.sessions[sessionId];
    const submission =
      sessionState?.submissionId && store.submissions[sessionState.submissionId]
        ? store.submissions[sessionState.submissionId]
        : null;
    res.json({
      sessionId,
      draft: sessionState?.draft ?? createEmptyDraft(),
      submission,
    });
  });

  app.put('/api/invitation/draft', requireAuth, (req: AuthenticatedRequest, res) => {
    const sessionId = req.session!.sessionId;
    const body = req.body;
    const store = readStore();
    const nowIso = new Date().toISOString();
    const existingSession = store.sessions[sessionId] ?? {
      sessionId,
      createdAt: nowIso,
      updatedAt: nowIso,
      draft: createEmptyDraft(),
      submissionId: null,
    };

    if (existingSession.submissionId && store.submissions[existingSession.submissionId]) {
      res.status(409).json({
        error: 'Uchrashuv allaqachon tasdiqlangan.',
        submission: store.submissions[existingSession.submissionId],
      });
      return;
    }

    let nextVenue: SessionDraft['venue'] = null;
    if (body?.venue && typeof body.venue === 'object') {
      const vName = sanitizeText(body.venue.name, 120);
      const vAddress = sanitizeText(body.venue.address, 240);
      const vId = sanitizeText(body.venue.id, 64) || 'custom';
      const vIsCustom = Boolean(body.venue.isCustom);
      const vCustomNote = sanitizeText(body.venue.customNote, 300);
      const rawVMapUrl = sanitizeText(body.venue.mapUrl, 400);
      const vMapUrl =
        rawVMapUrl && /^https:\/\/(www\.)?google\.[a-z.]+\/maps/i.test(rawVMapUrl)
          ? rawVMapUrl
          : undefined;
      if (vName || vIsCustom) {
        nextVenue = {
          id: vId,
          name: vName,
          address: vAddress,
          isCustom: vIsCustom,
          ...(vCustomNote ? { customNote: vCustomNote } : {}),
          ...(vMapUrl ? { mapUrl: vMapUrl } : {}),
        };
      }
    }

    const rawDate = sanitizeText(body?.date, 16);
    const nextDate = rawDate && isValidCalendarDate(rawDate) ? rawDate : null;

    const rawTime = sanitizeText(body?.time, 10);
    const nextTime = rawTime && TIME_REGEX.test(rawTime) ? rawTime : null;

    let nextOutfit: SessionDraft['outfit'] = null;
    if (body?.outfit && typeof body.outfit === 'object') {
      const sId = sanitizeText(body.outfit.styleId, 64);
      const sName = sanitizeText(body.outfit.styleName, 80);
      const cId = sanitizeText(body.outfit.colorId, 64);
      const cName = sanitizeText(body.outfit.colorName, 80);
      const cColor = sanitizeText(body.outfit.customColor, 80);
      const oNote = sanitizeText(body.outfit.note, 400);
      const rawRefId = body.outfit.referenceImageId;
      const validRefId =
        typeof rawRefId === 'string' &&
        UUID_REGEX.test(rawRefId) &&
        store.uploads[rawRefId]?.sessionId === sessionId
          ? rawRefId
          : null;
      if (sId && sName && cId && cName) {
        nextOutfit = {
          styleId: sId,
          styleName: sName,
          colorId: cId,
          colorName: cName,
          ...(cColor ? { customColor: cColor } : {}),
          ...(oNote ? { note: oNote } : {}),
          referenceImageId: validRefId,
        };
      }
    }

    const personalNote = sanitizeText(body?.personalNote, 500);
    const rawStep = sanitizeText(body?.currentStep, 32) as DraftStep;
    const currentStep = ALLOWED_DRAFT_STEPS.has(rawStep) ? rawStep : undefined;

    existingSession.draft = {
      venue: nextVenue,
      date: nextDate,
      time: nextTime,
      outfit: nextOutfit,
      personalNote,
      ...(currentStep ? { currentStep } : {}),
    };
    existingSession.updatedAt = nowIso;
    store.sessions[sessionId] = existingSession;
    writeStore(store);

    res.json({ ok: true, draft: existingSession.draft });
  });

  app.post('/api/invitation/confirm', requireAuth, async (req: AuthenticatedRequest, res) => {
    const sessionId = req.session!.sessionId;
    const body = req.body;
    const submissionId = sanitizeText(body?.submissionId, 64);
    if (!UUID_REGEX.test(submissionId)) {
      res.status(400).json({ error: 'Yuborish identifikatori noto‘g‘ri.' });
      return;
    }

    const storeSnapshot = readStore();
    const existingSession = storeSnapshot.sessions[sessionId];
    if (existingSession?.submissionId && storeSnapshot.submissions[existingSession.submissionId]) {
      res.json({
        ok: true,
        alreadySubmitted: true,
        submission: storeSnapshot.submissions[existingSession.submissionId],
      });
      return;
    }
    if (storeSnapshot.submissions[submissionId]) {
      res.json({
        ok: true,
        alreadySubmitted: true,
        submission: storeSnapshot.submissions[submissionId],
      });
      return;
    }

    const lockKey = `${sessionId}:${submissionId}`;
    if (inFlightSubmissions.has(lockKey) || inFlightSubmissions.has(sessionId)) {
      res.status(409).json({ error: 'So‘rov hozir yuborilmoqda, iltimos biroz kuting.' });
      return;
    }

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

    const styleId = sanitizeText(body?.outfit?.styleId, 64);
    const styleName = sanitizeText(body?.outfit?.styleName, 80);
    const colorId = sanitizeText(body?.outfit?.colorId, 64);
    const colorName = sanitizeText(body?.outfit?.colorName, 80);
    const customColor = sanitizeText(body?.outfit?.customColor, 80);
    const outfitNote = sanitizeText(body?.outfit?.note, 400);
    const rawRefImageId = body?.outfit?.referenceImageId;
    const referenceImageId =
      typeof rawRefImageId === 'string' &&
      UUID_REGEX.test(rawRefImageId) &&
      storeSnapshot.uploads[rawRefImageId]?.sessionId === sessionId
        ? rawRefImageId
        : null;

    if (!styleId || !styleName || !colorId || !colorName) {
      res.status(400).json({ error: 'Obraz uslubi va rangi tanlanishi shart.' });
      return;
    }

    const personalNote = sanitizeText(body?.personalNote, 500);
    const botToken = normalizeEnvSecret(process.env.TELEGRAM_BOT_TOKEN);
    const chatId = normalizeEnvSecret(process.env.TELEGRAM_CHAT_ID);

    if (!botToken || !chatId) {
      console.error('[telegram] Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID');
      res.status(503).json({
        error:
          'Telegram bot sozlamalari (TELEGRAM_BOT_TOKEN va TELEGRAM_CHAT_ID) serverda kiritilmagan. Administrator bilan bog‘laning.',
      });
      return;
    }

    inFlightSubmissions.add(lockKey);
    inFlightSubmissions.add(sessionId);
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

      const tgData = (await tgResponse.json().catch(() => null)) as {
        ok?: boolean;
        description?: string;
      } | null;
      if (!tgResponse.ok || !tgData?.ok) {
        console.error('[telegram] sendMessage failed:', {
          status: tgResponse.status,
          description: tgData?.description,
        });
        res.status(502).json({
          error:
            'Telegramga xabar yuborib bo‘lmadi. Iltimos, birozdan so‘ng qayta urinib ko‘ring.',
        });
        return;
      }

      if (referenceImageId) {
        const latestStore = readStore();
        const uploadMeta = latestStore.uploads[referenceImageId];
        if (uploadMeta && uploadMeta.sessionId === sessionId) {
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

      const nowIso = new Date().toISOString();
      const confirmedSubmission: StoredSubmission = {
        submissionId,
        sessionId,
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
        submittedAt: nowIso,
      };

      const nextStore = readStore();
      nextStore.submissions[submissionId] = confirmedSubmission;
      nextStore.processedIds[submissionId] = confirmedSubmission;
      const currentSession = nextStore.sessions[sessionId] ?? {
        sessionId,
        createdAt: nowIso,
        updatedAt: nowIso,
        draft: createEmptyDraft(),
        submissionId: null,
      };
      currentSession.submissionId = submissionId;
      currentSession.updatedAt = nowIso;
      nextStore.sessions[sessionId] = currentSession;
      writeStore(nextStore);

      res.json({
        ok: true,
        alreadySubmitted: false,
        submission: confirmedSubmission,
      });
    } catch (err) {
      console.error('[telegram] Unexpected error during confirmation:', {
        message: err instanceof Error ? err.message : String(err),
      });
      res.status(502).json({
        error: 'Tarmoq xatoligi yuz berdi. Iltimos, internetingizni tekshirib qayta urinib ko‘ring.',
      });
    } finally {
      inFlightSubmissions.delete(lockKey);
      inFlightSubmissions.delete(sessionId);
    }
  });

  app.delete('/api/invitation/submission', requireAuth, (req: AuthenticatedRequest, res) => {
    const sessionId = req.session!.sessionId;
    const store = readStore();
    const sessionState = store.sessions[sessionId];
    if (sessionState) {
      const refImageId =
        sessionState.submissionId && store.submissions[sessionState.submissionId]?.outfit.referenceImageId
          ? store.submissions[sessionState.submissionId].outfit.referenceImageId
          : sessionState.draft.outfit?.referenceImageId;

      if (refImageId && store.uploads[refImageId]?.sessionId === sessionId) {
        deleteUploadFile(refImageId, store);
      }

      // Reset only this visitor's active session state; keep historical submission records intact
      sessionState.submissionId = null;
      sessionState.draft = createEmptyDraft();
      sessionState.updatedAt = new Date().toISOString();
      store.sessions[sessionId] = sessionState;
      writeStore(store);
    }
    res.json({ ok: true, deleted: true });
  });

  app.use('/api', (req, res) => {
    console.warn(`[api] Unmatched API route: ${req.method} ${req.originalUrl || req.url}`);
    res.status(404).json({ error: 'API yo‘nalishi topilmadi.' });
  });

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    console.error('[api] Unhandled server error:', {
      method: req.method,
      path: req.originalUrl || req.url,
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    if (res.headersSent) return;
    res.status(500).json({
      error: 'Server xizmati vaqtincha ishlamayapti. Iltimos, birozdan so‘ng qayta urinib ko‘ring.',
    });
  });

  return app;
}

export const app = createApiApp();
export default app;
