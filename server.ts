import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Express, NextFunction, Request, Response } from 'express';
import 'dotenv/config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const AUTHORIZED_OWNER_EMAIL = 'amjidattari565@gmail.com';
const APP_PACKAGE_ID = 'com.apnahisabplus.app';
const OWNER_JWT_ISSUER = 'apna-hisab-plus';
const OWNER_JWT_AUDIENCE = 'owner-admin';
const OWNER_TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const SESSION_SECRET =
  process.env.OWNER_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.join(__dirname, '.data');
const UPDATES_FILE = path.join(DATA_DIR, 'app-updates.json');
const ZIP_FILENAME = 'ApnaHisaabPlus.zip';
const PREV_GITHUB_ZIP_FILENAME = 'Apna-Hisab-Plus-GitHub-Ready.zip';
const PREV_ZIP_FILENAME = 'Apna-Hisab-Plus-Final-Verified-Project.zip';
const ALT_ZIP_FILENAME = 'Apna-Hisab-Android-Project.zip';
const LEGACY_ZIP_FILENAME = 'Apna-Hisaab-Android-Project.zip';
const ZIP_CANDIDATE_PATHS = [
  path.join(__dirname, ZIP_FILENAME),
  `/.aistudio/artifacts/brain/b925d83c-0209-4af7-aff4-18e4071b0f6e/${ZIP_FILENAME}`,
  path.join(__dirname, PREV_GITHUB_ZIP_FILENAME),
  `/.aistudio/artifacts/brain/b925d83c-0209-4af7-aff4-18e4071b0f6e/${PREV_GITHUB_ZIP_FILENAME}`,
  path.join(__dirname, PREV_ZIP_FILENAME),
  path.join(__dirname, ALT_ZIP_FILENAME),
];

export type UpdateChannel = 'production' | 'beta' | 'internal';
export type UpdateStatus = 'draft' | 'published';

export interface AppUpdateRelease {
  id: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  channel: UpdateChannel;
  rolloutPercent: number;
  mandatory: boolean;
  releaseNotes: string;
  downloadUrl: string;
  apkSha256?: string;
  signingCertSha256?: string;
  manifestSignature?: string;
  status: UpdateStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

interface OwnerTokenPayload {
  iss: string;
  aud: string;
  sub: string;
  email: string;
  emailVerified: true;
  role: 'owner';
  iat: number;
  nbf: number;
  exp: number;
  jti: string;
}

interface AuthenticatedRequest extends Request {
  ownerClaims?: OwnerTokenPayload;
}

// Revoked owner token JTIs (jti -> exp timestamp ms)
const revokedOwnerJtis = new Map<string, number>();

function pruneRevokedJtis(now: number = Date.now()): void {
  for (const [jti, exp] of revokedOwnerJtis.entries()) {
    if (exp <= now) {
      revokedOwnerJtis.delete(jti);
    }
  }
}

export function revokeOwnerJti(jti: string, exp: number): void {
  pruneRevokedJtis();
  revokedOwnerJtis.set(jti, exp);
}

// Lightweight sliding-window rate limiter per IP + route bucket
interface RateBucket {
  count: number;
  resetAt: number;
}

function createRateLimiter(options: { windowMs: number; maxRequests: number }) {
  const buckets = new Map<string, RateBucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    if (buckets.size > 2000) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAt <= now) buckets.delete(k);
      }
    }
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${clientIp}`;
    const current = buckets.get(key);
    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }
    if (current.count >= options.maxRequests) {
      const retrySec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.status(429).json({
        ok: false,
        authorized: false,
        error: `Too many requests. Try again in ${retrySec} seconds.`,
      });
      return;
    }
    current.count += 1;
    next();
  };
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signOwnerToken(payload: OwnerTokenPayload): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const data = `${header}.${body}`;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyOwnerToken(token: string): OwnerTokenPayload | null {
  if (!token || token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  if (!header || !body || !sig) return null;

  try {
    const parsedHeader = JSON.parse(base64UrlDecode(header)) as { alg?: string; typ?: string };
    if (parsedHeader.alg !== 'HS256' || parsedHeader.typ !== 'JWT') return null;
  } catch {
    return null;
  }

  const data = `${header}.${body}`;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const now = Date.now();
    const parsed = JSON.parse(base64UrlDecode(body)) as Partial<OwnerTokenPayload>;
    if (
      parsed.iss !== OWNER_JWT_ISSUER ||
      parsed.aud !== OWNER_JWT_AUDIENCE ||
      parsed.role !== 'owner' ||
      parsed.emailVerified !== true ||
      typeof parsed.email !== 'string' ||
      parsed.email.trim().toLowerCase() !== AUTHORIZED_OWNER_EMAIL ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= now ||
      typeof parsed.nbf !== 'number' ||
      parsed.nbf > now + 5_000 ||
      typeof parsed.sub !== 'string' ||
      !parsed.sub ||
      typeof parsed.jti !== 'string' ||
      !parsed.jti
    ) {
      return null;
    }
    pruneRevokedJtis(now);
    if (revokedOwnerJtis.has(parsed.jti)) {
      return null;
    }
    return parsed as OwnerTokenPayload;
  } catch {
    return null;
  }
}

function requireVerifiedOwner(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      ok: false,
      error: 'Owner authentication required. Sign in with the authorized owner Gmail account.',
    });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const claims = verifyOwnerToken(token);
  if (!claims) {
    res.status(403).json({
      ok: false,
      error: 'Access denied. Only verified owner account credentials are permitted.',
    });
    return;
  }
  req.ownerClaims = claims;
  next();
}

function readUpdatesStore(storePath: string = UPDATES_FILE): AppUpdateRelease[] {
  try {
    if (!fs.existsSync(storePath)) {
      return [];
    }
    const raw = fs.readFileSync(storePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AppUpdateRelease[]) : [];
  } catch {
    return [];
  }
}

function writeUpdatesStore(releases: AppUpdateRelease[], storePath: string = UPDATES_FILE): void {
  const dir = path.dirname(storePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpFile = `${storePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(releases, null, 2), 'utf8');
  fs.renameSync(tmpFile, storePath);
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  let lower = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!lower) return true;
  if (lower.startsWith('::ffff:')) {
    lower = lower.slice(7);
  }
  const hexMapped = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(lower);
  if (hexMapped) {
    const hi = parseInt(hexMapped[1], 16);
    const lo = parseInt(hexMapped[2], 16);
    lower = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }
  if (lower === 'localhost' || lower.endsWith('.local') || lower === '::1' || lower === '::') {
    return true;
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(lower)) {
    const parts = lower.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
    return true;
  }
  return false;
}

export function sanitizeHttpsUrl(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: '' };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Download URL must be a string.' };
  }
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: '' };
  if (trimmed.length > 500) {
    return { ok: false, error: 'Download URL is too long.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { ok: false, error: 'Download URL must use HTTPS.' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, error: 'Download URL must not embed credentials.' };
    }
    if (isPrivateOrLocalHostname(parsed.hostname)) {
      return { ok: false, error: 'Download URL cannot target localhost or private network addresses.' };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, error: 'Download URL must be a valid HTTPS URL.' };
  }
}

function sanitizeOptionalSha256(
  raw: unknown,
  label: string
): { ok: true; value: string } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: '' };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: `${label} must be a 64-character hex string.` };
  }
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return { ok: true, value: '' };
  if (!/^[0-9a-f]{64}$/.test(cleaned)) {
    return { ok: false, error: `${label} must be a valid 64-character SHA-256 hex digest.` };
  }
  return { ok: true, value: cleaned };
}

function buildCanonicalReleasePayload(release: Pick<
  AppUpdateRelease,
  | 'packageName'
  | 'versionName'
  | 'versionCode'
  | 'channel'
  | 'mandatory'
  | 'apkSha256'
  | 'signingCertSha256'
  | 'downloadUrl'
  | 'publishedAt'
  | 'updatedAt'
>): string {
  return [
    release.packageName || APP_PACKAGE_ID,
    release.versionName.trim(),
    String(release.versionCode),
    release.channel,
    release.mandatory ? '1' : '0',
    (release.apkSha256 || '').trim().toLowerCase(),
    (release.signingCertSha256 || '').trim().toLowerCase(),
    release.downloadUrl.trim(),
    (release.publishedAt || release.updatedAt || '').trim(),
  ].join('|');
}

function signReleaseManifestIfConfigured(release: AppUpdateRelease): string | undefined {
  const privatePem = (process.env.UPDATE_MANIFEST_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  if (!privatePem) return undefined;
  try {
    const canonical = buildCanonicalReleasePayload(release);
    const sig = crypto.sign('sha256', Buffer.from(canonical, 'utf8'), {
      key: privatePem,
      dsaEncoding: 'ieee-p1363',
    });
    return sig.toString('base64url');
  } catch {
    return undefined;
  }
}

function isDirectApkDownloadUrl(urlStr: string): boolean {
  if (!urlStr) return false;
  try {
    const parsed = new URL(urlStr);
    return parsed.pathname.toLowerCase().endsWith('.apk');
  } catch {
    return false;
  }
}

function validateNewReleasePayload(body: Record<string, unknown>):
  | {
      ok: true;
      data: {
        packageName: string;
        versionName: string;
        versionCode: number;
        channel: UpdateChannel;
        rolloutPercent: number;
        mandatory: boolean;
        releaseNotes: string;
        downloadUrl: string;
        apkSha256: string;
        signingCertSha256: string;
        status: UpdateStatus;
      };
    }
  | { ok: false; error: string } {
  const packageName = typeof body.packageName === 'string' && body.packageName.trim()
    ? body.packageName.trim()
    : APP_PACKAGE_ID;
  if (packageName !== APP_PACKAGE_ID) {
    return { ok: false, error: `Package ID must strictly match ${APP_PACKAGE_ID}.` };
  }

  const versionName = typeof body.versionName === 'string' ? body.versionName.trim() : '';
  if (!/^\d+\.\d+\.\d+(-[a-zA-Z0-9.-]{1,16})?$/.test(versionName) || versionName.length > 32) {
    return { ok: false, error: 'Version name must follow semantic versioning (e.g. 1.2.0).' };
  }

  const versionCode = Number(body.versionCode);
  if (!Number.isInteger(versionCode) || versionCode < 1 || versionCode > 9_999_999) {
    return { ok: false, error: 'Version code must be an integer between 1 and 9999999.' };
  }

  const channel: UpdateChannel =
    body.channel === 'beta' || body.channel === 'internal' ? body.channel : 'production';

  const rolloutPercent =
    body.rolloutPercent === undefined ? 100 : Number(body.rolloutPercent);
  if (!Number.isInteger(rolloutPercent) || rolloutPercent < 1 || rolloutPercent > 100) {
    return { ok: false, error: 'Rollout percentage must be an integer between 1 and 100.' };
  }

  const releaseNotes = typeof body.releaseNotes === 'string' ? body.releaseNotes.trim() : '';
  if (!releaseNotes || releaseNotes.length > 2000) {
    return { ok: false, error: 'Release notes are required (max 2000 characters).' };
  }

  const urlCheck = sanitizeHttpsUrl(body.downloadUrl);
  if (!urlCheck.ok) {
    return urlCheck;
  }

  const apkHashCheck = sanitizeOptionalSha256(body.apkSha256, 'APK SHA-256');
  if (!apkHashCheck.ok) {
    return apkHashCheck;
  }

  const certHashCheck = sanitizeOptionalSha256(body.signingCertSha256, 'Signing cert SHA-256');
  if (!certHashCheck.ok) {
    return certHashCheck;
  }

  const status: UpdateStatus = body.status === 'published' ? 'published' : 'draft';
  const mandatory = Boolean(body.mandatory);

  if (
    status === 'published' &&
    isDirectApkDownloadUrl(urlCheck.value) &&
    (!apkHashCheck.value || !certHashCheck.value)
  ) {
    return {
      ok: false,
      error:
        'Published direct APK updates require both APK SHA-256 and Signing Cert SHA-256 digests.',
    };
  }

  return {
    ok: true,
    data: {
      packageName,
      versionName,
      versionCode,
      channel,
      rolloutPercent,
      mandatory,
      releaseNotes,
      downloadUrl: urlCheck.value,
      apkSha256: apkHashCheck.value,
      signingCertSha256: certHashCheck.value,
      status,
    },
  };
}

function findAvailableZipPath(): string | null {
  for (const candidate of ZIP_CANDIDATE_PATHS) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function createApiApp(options?: { updatesFile?: string }): Express {
  const updatesFile = options?.updatesFile ?? UPDATES_FILE;
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ ok: false, error: 'Invalid JSON request payload.' });
      return;
    }
    if (err instanceof SyntaxError) {
      res.status(400).json({ ok: false, error: 'Invalid JSON request payload.' });
      return;
    }
    next(err);
  });

  const authRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 30 });
  const ownerWriteRateLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, maxRequests: 60 });
  const zipRateLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, maxRequests: 20 });

  // Global defensive security headers (keeps iframe compatibility without X-Frame-Options)
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=(self)');
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');

    const origin = req.headers.origin;
    if (origin) {
      const configuredAppUrl = (process.env.APP_URL || '').trim();
      let configuredOrigin = '';
      try {
        if (configuredAppUrl) configuredOrigin = new URL(configuredAppUrl).origin;
      } catch {
        configuredOrigin = '';
      }

      const allowedOrigins = new Set(
        [
          'http://localhost:3000',
          'https://localhost',
          'capacitor://localhost',
          configuredOrigin,
        ].filter(Boolean)
      );

      let isLocalhostMatch = false;
      try {
        const parsedOrigin = new URL(origin);
        isLocalhostMatch =
          parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1';
      } catch {
        isLocalhostMatch = false;
      }

      if (allowedOrigins.has(origin) || (process.env.NODE_ENV !== 'production' && isLocalhostMatch)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
      }
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, app: 'Apna Hisab Plus' });
  });

  /**
   * Server-side Google OAuth access_token verification.
   * Verifies email + email_verified + sub + positive lifetime + aud/azp directly with Google APIs
   * before issuing a short-lived signed owner session token ONLY for amjidattari565@gmail.com.
   */
  app.post('/api/auth/verify-google', authRateLimiter, async (req: Request, res: Response) => {
    const rawToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
    if (!rawToken || rawToken.length > 4096 || /\s/.test(rawToken)) {
      res.status(400).json({
        authorized: false,
        error: 'A valid Google OAuth access token is required.',
      });
      return;
    }

    const configuredClientId = (
      process.env.GOOGLE_CLIENT_ID ||
      process.env.VITE_GOOGLE_CLIENT_ID ||
      ''
    ).trim();

    if (process.env.NODE_ENV === 'production' && !configuredClientId) {
      res.status(503).json({
        authorized: false,
        error: 'Server Google OAuth client configuration is incomplete.',
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10_000);
      const [userInfoRes, tokenInfoRes] = await Promise.all([
        fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${rawToken}` },
          signal: controller.signal,
        }),
        fetch(
          `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(rawToken)}`,
          { signal: controller.signal }
        ),
      ]).finally(() => clearTimeout(timeoutId));

      if (!userInfoRes.ok || !tokenInfoRes.ok) {
        res.status(401).json({
          authorized: false,
          error: 'Google authentication token could not be verified.',
        });
        return;
      }

      const userInfo = (await userInfoRes.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
      };
      const tokenInfo = (await tokenInfoRes.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean | string;
        aud?: string;
        azp?: string;
        expires_in?: string | number;
      };

      if (
        configuredClientId &&
        tokenInfo.aud !== configuredClientId &&
        tokenInfo.azp !== configuredClientId
      ) {
        res.status(403).json({
          authorized: false,
          error: 'Google token audience mismatch.',
        });
        return;
      }

      const expiresInSec =
        tokenInfo.expires_in !== undefined ? Number(tokenInfo.expires_in) : 3600;
      if (!Number.isFinite(expiresInSec) || expiresInSec <= 0) {
        res.status(401).json({
          authorized: false,
          error: 'Google token has expired.',
        });
        return;
      }

      const userEmail = (userInfo.email || '').trim().toLowerCase();
      const tokenEmail = (tokenInfo.email || '').trim().toLowerCase();
      const emailVerified =
        userInfo.email_verified === true &&
        (tokenInfo.email_verified === true || tokenInfo.email_verified === 'true');

      if (
        !userEmail ||
        !tokenEmail ||
        userEmail !== tokenEmail ||
        !userInfo.sub ||
        (tokenInfo.sub && tokenInfo.sub !== userInfo.sub)
      ) {
        res.status(401).json({
          authorized: false,
          error: 'Verified Google email claim is missing or inconsistent.',
        });
        return;
      }

      if (!emailVerified || userEmail !== AUTHORIZED_OWNER_EMAIL) {
        res.json({
          authorized: false,
          verifiedEmail: userEmail,
          emailVerified,
        });
        return;
      }

      const now = Date.now();
      const claims: OwnerTokenPayload = {
        iss: OWNER_JWT_ISSUER,
        aud: OWNER_JWT_AUDIENCE,
        sub: userInfo.sub,
        email: AUTHORIZED_OWNER_EMAIL,
        emailVerified: true,
        role: 'owner',
        iat: now,
        nbf: now,
        exp: now + OWNER_TOKEN_TTL_MS,
        jti: crypto.randomUUID(),
      };
      const ownerToken = signOwnerToken(claims);

      res.json({
        authorized: true,
        verifiedEmail: AUTHORIZED_OWNER_EMAIL,
        emailVerified: true,
        ownerToken,
        expiresAt: claims.exp,
      });
    } catch {
      res.status(502).json({
        authorized: false,
        error: 'Unable to reach Google identity verification service.',
      });
    }
  });

  // Public read-only published release check (never exposes drafts or owner controls)
  app.get('/api/app-updates/latest', (_req: Request, res: Response) => {
    const releases = readUpdatesStore(updatesFile);
    const published = releases
      .filter((r) => r.status === 'published')
      .sort((a, b) => b.versionCode - a.versionCode);
    const latest = published[0] ?? null;
    res.json({
      release: latest
        ? {
            id: latest.id,
            packageName: latest.packageName || APP_PACKAGE_ID,
            versionName: latest.versionName,
            versionCode: latest.versionCode,
            channel: latest.channel,
            rolloutPercent: latest.rolloutPercent,
            mandatory: latest.mandatory,
            releaseNotes: latest.releaseNotes,
            downloadUrl: latest.downloadUrl,
            ...(latest.apkSha256 ? { apkSha256: latest.apkSha256 } : {}),
            ...(latest.signingCertSha256 ? { signingCertSha256: latest.signingCertSha256 } : {}),
            ...(latest.manifestSignature ? { manifestSignature: latest.manifestSignature } : {}),
            publishedAt: latest.publishedAt ?? latest.updatedAt,
          }
        : null,
    });
  });

  // Owner session verification check
  app.get('/api/owner/session', requireVerifiedOwner, (req: AuthenticatedRequest, res: Response) => {
    res.json({
      authorized: true,
      email: req.ownerClaims?.email ?? AUTHORIZED_OWNER_EMAIL,
      expiresAt: req.ownerClaims?.exp ?? 0,
    });
  });

  // Explicit server-side owner session revocation (logout)
  app.post('/api/owner/logout', requireVerifiedOwner, (req: AuthenticatedRequest, res: Response) => {
    if (req.ownerClaims?.jti && req.ownerClaims.exp) {
      revokeOwnerJti(req.ownerClaims.jti, req.ownerClaims.exp);
    }
    res.json({ ok: true });
  });

  // Protected Owner-Only App Update Management endpoints
  app.get('/api/owner/updates', requireVerifiedOwner, (_req: AuthenticatedRequest, res: Response) => {
    const updates = readUpdatesStore(updatesFile).sort((a, b) => b.versionCode - a.versionCode);
    res.json({
      ok: true,
      ownerEmail: AUTHORIZED_OWNER_EMAIL,
      updates,
    });
  });

  app.post(
    '/api/owner/updates',
    ownerWriteRateLimiter,
    requireVerifiedOwner,
    (req: AuthenticatedRequest, res: Response) => {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const validation = validateNewReleasePayload(body);
      if (!validation.ok) {
        res.status(400).json({ ok: false, error: validation.error });
        return;
      }

      const existing = readUpdatesStore(updatesFile);
      const highestPublishedInChannel = existing
        .filter((r) => r.status === 'published' && r.channel === validation.data.channel)
        .reduce((max, r) => Math.max(max, r.versionCode), 0);

      if (
        validation.data.status === 'published' &&
        validation.data.versionCode <= highestPublishedInChannel
      ) {
        res.status(409).json({
          ok: false,
          error: `Anti-downgrade protection: published versionCode (${validation.data.versionCode}) must exceed existing published build (${highestPublishedInChannel}) in ${validation.data.channel}.`,
        });
        return;
      }

      const nowIso = new Date().toISOString();
      const release: AppUpdateRelease = {
        id: `rel_${crypto.randomUUID().slice(0, 12)}`,
        packageName: validation.data.packageName,
        versionName: validation.data.versionName,
        versionCode: validation.data.versionCode,
        channel: validation.data.channel,
        rolloutPercent: validation.data.rolloutPercent,
        mandatory: validation.data.mandatory,
        releaseNotes: validation.data.releaseNotes,
        downloadUrl: validation.data.downloadUrl,
        ...(validation.data.apkSha256 ? { apkSha256: validation.data.apkSha256 } : {}),
        ...(validation.data.signingCertSha256
          ? { signingCertSha256: validation.data.signingCertSha256 }
          : {}),
        status: validation.data.status,
        createdBy: req.ownerClaims?.email ?? AUTHORIZED_OWNER_EMAIL,
        createdAt: nowIso,
        updatedAt: nowIso,
        ...(validation.data.status === 'published' ? { publishedAt: nowIso } : {}),
      };

      const sig = signReleaseManifestIfConfigured(release);
      if (sig) {
        release.manifestSignature = sig;
      }

      const next = [release, ...existing];
      writeUpdatesStore(next, updatesFile);
      res.status(201).json({ ok: true, release });
    }
  );

  app.patch(
    '/api/owner/updates/:id',
    ownerWriteRateLimiter,
    requireVerifiedOwner,
    (req: AuthenticatedRequest, res: Response) => {
      const id = req.params.id?.trim();
      if (!id || !/^rel_[a-zA-Z0-9-]{4,32}$/.test(id)) {
        res.status(400).json({ ok: false, error: 'Invalid release ID.' });
        return;
      }

      const existing = readUpdatesStore(updatesFile);
      const target = existing.find((item) => item.id === id);
      if (!target) {
        res.status(404).json({ ok: false, error: 'Update release not found.' });
        return;
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const nextStatus: UpdateStatus =
        body.status === 'published' ? 'published' : body.status === 'draft' ? 'draft' : target.status;

      const highestOtherPublished = existing
        .filter(
          (r) =>
            r.id !== target.id && r.status === 'published' && r.channel === target.channel
        )
        .reduce((max, r) => Math.max(max, r.versionCode), 0);

      if (nextStatus === 'published' && target.versionCode <= highestOtherPublished) {
        res.status(409).json({
          ok: false,
          error: `Anti-downgrade protection: cannot publish build ${target.versionCode} below or equal to published build ${highestOtherPublished}.`,
        });
        return;
      }

      const nextRollout =
        body.rolloutPercent !== undefined ? Number(body.rolloutPercent) : target.rolloutPercent;
      if (!Number.isInteger(nextRollout) || nextRollout < 1 || nextRollout > 100) {
        res.status(400).json({ ok: false, error: 'Rollout percentage must be between 1 and 100.' });
        return;
      }

      const nextNotes =
        typeof body.releaseNotes === 'string' ? body.releaseNotes.trim() : target.releaseNotes;
      if (!nextNotes || nextNotes.length > 2000) {
        res
          .status(400)
          .json({ ok: false, error: 'Release notes are required (max 2000 characters).' });
        return;
      }

      const urlCheck =
        body.downloadUrl !== undefined
          ? sanitizeHttpsUrl(body.downloadUrl)
          : { ok: true as const, value: target.downloadUrl };
      if (!urlCheck.ok) {
        res.status(400).json({ ok: false, error: urlCheck.error });
        return;
      }

      const apkHashCheck =
        body.apkSha256 !== undefined
          ? sanitizeOptionalSha256(body.apkSha256, 'APK SHA-256')
          : { ok: true as const, value: target.apkSha256 ?? '' };
      if (!apkHashCheck.ok) {
        res.status(400).json({ ok: false, error: apkHashCheck.error });
        return;
      }

      const certHashCheck =
        body.signingCertSha256 !== undefined
          ? sanitizeOptionalSha256(body.signingCertSha256, 'Signing cert SHA-256')
          : { ok: true as const, value: target.signingCertSha256 ?? '' };
      if (!certHashCheck.ok) {
        res.status(400).json({ ok: false, error: certHashCheck.error });
        return;
      }

      if (
        nextStatus === 'published' &&
        isDirectApkDownloadUrl(urlCheck.value) &&
        (!apkHashCheck.value || !certHashCheck.value)
      ) {
        res.status(400).json({
          ok: false,
          error:
            'Published direct APK updates require both APK SHA-256 and Signing Cert SHA-256 digests.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      const updated: AppUpdateRelease = {
        ...target,
        packageName: target.packageName || APP_PACKAGE_ID,
        status: nextStatus,
        rolloutPercent: nextRollout,
        mandatory: body.mandatory !== undefined ? Boolean(body.mandatory) : target.mandatory,
        releaseNotes: nextNotes,
        downloadUrl: urlCheck.value,
        ...(apkHashCheck.value ? { apkSha256: apkHashCheck.value } : {}),
        ...(certHashCheck.value ? { signingCertSha256: certHashCheck.value } : {}),
        updatedAt: nowIso,
        ...(nextStatus === 'published' && !target.publishedAt ? { publishedAt: nowIso } : {}),
      };

      const sig = signReleaseManifestIfConfigured(updated);
      if (sig) {
        updated.manifestSignature = sig;
      }

      writeUpdatesStore(
        existing.map((item) => (item.id === id ? updated : item)),
        updatesFile
      );
      res.json({ ok: true, release: updated });
    }
  );

  app.delete(
    '/api/owner/updates/:id',
    ownerWriteRateLimiter,
    requireVerifiedOwner,
    (req: AuthenticatedRequest, res: Response) => {
      const id = req.params.id?.trim();
      if (!id || !/^rel_[a-zA-Z0-9-]{4,32}$/.test(id)) {
        res.status(400).json({ ok: false, error: 'Invalid release ID.' });
        return;
      }
      const existing = readUpdatesStore(updatesFile);
      const filtered = existing.filter((item) => item.id !== id);
      if (filtered.length === existing.length) {
        res.status(404).json({ ok: false, error: 'Update release not found.' });
        return;
      }
      writeUpdatesStore(filtered, updatesFile);
      res.json({ ok: true });
    }
  );

  // Public Google Play Compliance pages (static informative HTML, zero user input interpolation)
  app.get('/privacy-policy', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Privacy Policy — Apna Hisab Plus</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#FFF8F0;color:#18181b;margin:0;padding:24px;line-height:1.6}
    main{max-width:740px;margin:0 auto;background:#fff;border:1px solid #d1fae5;border-radius:18px;padding:28px}
    h1{color:#0B7A43;margin-top:0;font-size:1.5rem}
    h2{color:#065f46;font-size:1.05rem;margin-top:1.4rem}
    .meta{font-size:.85rem;color:#52525b}
    a{color:#0B7A43;font-weight:600}
  </style>
</head>
<body>
  <main>
    <h1>Privacy Policy — Apna Hisab Plus</h1>
    <p class="meta">Package ID: <code>com.apnahisabplus.app</code> &middot; Last updated: December 2026</p>
    <p><strong>Apna Hisab Plus</strong> is an offline-first personal savings and business ledger app. It is not a bank and never collects bank or ATM PINs.</p>
    <h2>1. Data Stored Locally on Your Device</h2>
    <p>Savings goals, categories, Savings Maps, Home Hisab entries, Business Khata logs, reminders, and local PIN/password hashes (salted PBKDF2-SHA256) stay on your device encrypted at rest with AES-256-GCM (hardware AndroidKeyStore on Android / non-extractable WebCrypto keys on web) and a local IndexedDB recovery mirror.</p>
    <h2>2. Optional Google Sign-In &amp; Network Requests</h2>
    <p>When Google Sign-In is configured and selected, only basic identity claims (<code>openid</code>, <code>email</code>, <code>profile</code>) are verified directly with Google APIs (and our verification endpoint <code>/api/auth/verify-google</code> when configured) solely for account identification and authorized owner release checks. Financial records stay on your device unless you manually export a backup or configure a custom HTTPS sync endpoint.</p>
    <h2>3. Biometrics &amp; Device Permissions</h2>
    <p>Biometric unlock uses on-device Android BiometricPrompt / AndroidKeyStore or WebAuthn cryptography; biometric data never leaves your device. <code>POST_NOTIFICATIONS</code> and <code>VIBRATE</code> are used strictly for local savings reminders, and <code>INTERNET</code> is used only for optional sign-in, read-only release checks, or custom HTTPS sync.</p>
    <h2>4. Advertising Status &amp; Children&rsquo;s Privacy</h2>
    <p>Apna Hisab Plus keeps advertising strictly disabled (<code>ADS_ENABLED = false</code>), bundles zero ad SDKs, declares no AdMob App ID in the manifest, removes <code>com.google.android.gms.permission.AD_ID</code>, displays zero ads, and never sells or rents user financial records. This app is intended for general bookkeeping (ages 13+) and is not directed to children under 13.</p>
    <h2>5. Backups &amp; Data Deletion</h2>
    <p>You control backups manually via JSON export (optionally encrypted with AES-256-GCM passphrase). You can delete your account credentials or wipe all local records anytime inside the app via <strong>Profile &rarr; Delete Account &amp; Data</strong>, or review full steps at <a href="/account-deletion">/account-deletion</a>.</p>
    <h2>6. Contact</h2>
    <p>Privacy and support inquiries: <a href="mailto:amjidattari565@gmail.com">amjidattari565@gmail.com</a></p>
  </main>
</body>
</html>`);
  });

  app.get('/account-deletion', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Account &amp; Data Deletion — Apna Hisab Plus</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#FFF8F0;color:#18181b;margin:0;padding:24px;line-height:1.6}
    main{max-width:740px;margin:0 auto;background:#fff;border:1px solid #fecaca;border-radius:18px;padding:28px}
    h1{color:#b91c1c;margin-top:0;font-size:1.5rem}
    h2{color:#18181b;font-size:1.05rem;margin-top:1.4rem}
    .meta{font-size:.85rem;color:#52525b}
    a{color:#0B7A43;font-weight:600}
  </style>
</head>
<body>
  <main>
    <h1>Account &amp; Data Deletion — Apna Hisab Plus</h1>
    <p class="meta">Package ID: <code>com.apnahisabplus.app</code></p>
    <p>Apna Hisab Plus stores all financial ledgers locally on your device rather than in a remote cloud database. You have immediate self-service deletion options inside the app:</p>
    <h2>Option A: In-App Self-Service Deletion (Immediate)</h2>
    <ol>
      <li>Open <strong>Apna Hisab Plus</strong> and go to <strong>Profile</strong> or <strong>Settings</strong>.</li>
      <li>Select <strong>Delete Account &amp; Data</strong>.</li>
      <li>Choose either:
        <ul>
          <li><strong>Delete Account Only</strong>: clears your signed-in session, email account record, profile email/photo, and password while preserving your offline savings and business ledgers.</li>
          <li><strong>Delete Account &amp; All Local Data</strong>: permanently deletes all savings goals, entries, Savings Maps, Home Hisab records, Business Khata records, PIN/password hashes, IndexedDB mirrors, biometric enrollments, and AndroidKeyStore vault keys.</li>
        </ul>
      </li>
    </ol>
    <h2>Option B: Assistance &amp; Revoking Google Access</h2>
    <p>You can revoke OAuth access anytime in your <a href="https://myaccount.google.com/permissions" rel="noopener noreferrer">Google Account Permissions</a>. If you signed in as the app owner and wish to confirm session revocation or request deletion assistance, contact <a href="mailto:amjidattari565@gmail.com">amjidattari565@gmail.com</a>.</p>
    <p><a href="/privacy-policy">&larr; View Privacy Policy</a></p>
  </main>
</body>
</html>`);
  });

  // Download route for complete Android Project ZIP
  app.get(
    [
      `/${ZIP_FILENAME}`,
      `/${PREV_GITHUB_ZIP_FILENAME}`,
      `/${PREV_ZIP_FILENAME}`,
      `/${ALT_ZIP_FILENAME}`,
      `/${LEGACY_ZIP_FILENAME}`,
    ],
    zipRateLimiter,
    (_req: Request, res: Response, next: NextFunction) => {
      const zipPath = findAvailableZipPath();
      if (!zipPath) {
        next();
        return;
      }
      const stat = fs.statSync(zipPath);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Content-Disposition', `attachment; filename="${ZIP_FILENAME}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      fs.createReadStream(zipPath).pipe(res);
    }
  );

  return app;
}

async function startServer(): Promise<void> {
  const app = createApiApp();

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/') || req.path.endsWith('.zip')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Apna Hisab Plus server running on http://0.0.0.0:${PORT}`);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  void startServer();
}
