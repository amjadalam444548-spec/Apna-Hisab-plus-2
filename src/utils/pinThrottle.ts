import {
  readSecureStorageItem,
  removeSecureStorageItem,
  writeSecureStorageItem,
} from './storageCrypto';

export const PIN_THROTTLE_STORAGE_KEY = 'apna_v2_pin_throttle';
export const PASSWORD_THROTTLE_STORAGE_KEY = 'apna_v2_pwd_throttle';
export const ADMIN_THROTTLE_STORAGE_KEY = 'apna_v2_admin_throttle';
export const EMAIL_THROTTLE_STORAGE_KEY = 'apna_v2_email_throttle';
export const FREE_PIN_ATTEMPTS = 5;
export const MAX_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes max delay (never permanent lockout)

// Progressive cooldown steps starting at the 5th failed attempt
const COOLDOWN_SCHEDULE_MS = [
  30_000,   // Attempt 5 -> 30s
  60_000,   // Attempt 6 -> 1m
  120_000,  // Attempt 7 -> 2m
  300_000,  // Attempt 8 -> 5m
  900_000,  // Attempt 9+ -> 15m cap
];

export interface PinThrottleRecord {
  failedAttempts: number;
  lockoutUntil: number;
  lastFailedAt: number;
}

export interface PinThrottleStatus {
  allowed: boolean;
  failedAttempts: number;
  remainingMs: number;
  lockoutUntil: number;
  attemptsBeforeCooldown: number;
}

function readThrottleRecord(now: number, storageKey: string): PinThrottleRecord {
  try {
    const raw = readSecureStorageItem(storageKey);
    if (!raw) {
      return { failedAttempts: 0, lockoutUntil: 0, lastFailedAt: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<PinThrottleRecord>;
    const failedAttempts =
      typeof parsed.failedAttempts === 'number' &&
      Number.isInteger(parsed.failedAttempts) &&
      parsed.failedAttempts >= 0
        ? Math.min(parsed.failedAttempts, 1000)
        : 0;
    const rawLockoutUntil =
      typeof parsed.lockoutUntil === 'number' && Number.isFinite(parsed.lockoutUntil)
        ? parsed.lockoutUntil
        : 0;
    // Clamp against forward clock skew so user is never locked past MAX_COOLDOWN_MS
    const lockoutUntil =
      rawLockoutUntil > now ? Math.min(rawLockoutUntil, now + MAX_COOLDOWN_MS) : 0;
    const lastFailedAt =
      typeof parsed.lastFailedAt === 'number' && Number.isFinite(parsed.lastFailedAt)
        ? parsed.lastFailedAt
        : 0;
    return { failedAttempts, lockoutUntil, lastFailedAt };
  } catch {
    return { failedAttempts: 0, lockoutUntil: 0, lastFailedAt: 0 };
  }
}

function writeThrottleRecord(record: PinThrottleRecord, storageKey: string): void {
  try {
    const serialized = JSON.stringify(record);
    writeSecureStorageItem(storageKey, serialized);
  } catch {
    // Best-effort persistence
  }
}

export function computeCooldownForAttempts(failedAttempts: number): number {
  if (failedAttempts < FREE_PIN_ATTEMPTS) return 0;
  const idx = Math.min(
    COOLDOWN_SCHEDULE_MS.length - 1,
    failedAttempts - FREE_PIN_ATTEMPTS
  );
  return COOLDOWN_SCHEDULE_MS[idx];
}

export function getPinThrottleStatus(
  now: number = Date.now(),
  storageKey: string = PIN_THROTTLE_STORAGE_KEY
): PinThrottleStatus {
  const record = readThrottleRecord(now, storageKey);
  const remainingMs = Math.max(0, record.lockoutUntil - now);
  return {
    allowed: remainingMs === 0,
    failedAttempts: record.failedAttempts,
    remainingMs,
    lockoutUntil: record.lockoutUntil,
    attemptsBeforeCooldown: Math.max(0, FREE_PIN_ATTEMPTS - record.failedAttempts),
  };
}

export function recordFailedPinAttempt(
  now: number = Date.now(),
  storageKey: string = PIN_THROTTLE_STORAGE_KEY
): PinThrottleStatus {
  const prev = readThrottleRecord(now, storageKey);
  const failedAttempts = prev.failedAttempts + 1;
  const cooldownMs = computeCooldownForAttempts(failedAttempts);
  const lockoutUntil = cooldownMs > 0 ? now + cooldownMs : 0;
  const next: PinThrottleRecord = {
    failedAttempts,
    lockoutUntil,
    lastFailedAt: now,
  };
  writeThrottleRecord(next, storageKey);
  return getPinThrottleStatus(now, storageKey);
}

export function resetPinThrottle(storageKey: string = PIN_THROTTLE_STORAGE_KEY): void {
  try {
    removeSecureStorageItem(storageKey);
  } catch {
    // Ignore cleanup failures
  }
}

export function formatCooldownDuration(ms: number): string {
  const totalSeconds = Math.max(1, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs}s`;
  if (secs === 0) return `${mins}m`;
  return `${mins}m ${secs}s`;
}
