import { detectDeviceLanguage, SUPPORTED_LANGUAGES } from '../i18n/types';
import {
  AppSettings,
  AuthSessionRecord,
  BusinessAnswers,
  BusinessEntry,
  BusinessQuestionKey,
  BusinessToolType,
  EmailAccountRecord,
  GoalCategory,
  GoalTrackingCategory,
  HomeHisabEntry,
  LanguageCode,
  LoanRepayment,
  ReminderSettings,
  SavingsEntry,
  SavingsGoal,
  SavingsMap,
  SavingsMapBox,
  SecuritySettings,
  UserProfile,
} from '../types/apna';
import {
  addMonthsIso,
  getTodayIso,
  HIDDEN_OR_REMOVED_GOAL_IDS,
} from '../utils/calculations';
import {
  base64UrlToBytes,
  bytesToBase64Url,
  clearLocalBiometricCredential,
  generateSalt,
  hashSecret,
  needsHashUpgrade,
  verifySecret,
} from '../utils/crypto';
import {
  DEFAULT_COUNTRY_CODE,
  DEFAULT_CURRENCY_CODE,
  getCountryOption,
  getCurrencyOption,
  setActiveCurrencyAndCountry,
} from '../utils/currency';
import {
  clearAllOfflineDbData,
  mirrorKeyToOfflineDb,
  removeKeyFromOfflineDb,
  rotateStorageEpoch,
} from '../utils/offlineSync';
import {
  ADMIN_THROTTLE_STORAGE_KEY,
  EMAIL_THROTTLE_STORAGE_KEY,
  formatCooldownDuration,
  getPinThrottleStatus,
  PASSWORD_THROTTLE_STORAGE_KEY,
  PIN_THROTTLE_STORAGE_KEY,
  recordFailedPinAttempt,
  resetPinThrottle,
} from '../utils/pinThrottle';
import {
  clearVaultKeystoreData,
  flushEncryptedWrites,
  isEncryptedStorageKey,
  readSecureStorageItem,
  removeSecureStorageItem,
  writeSecureStorageItem,
} from '../utils/storageCrypto';

const KEYS = {
  PROFILE: 'apna_v2_profile',
  GOALS: 'apna_v2_goals',
  ENTRIES: 'apna_v2_entries',
  REMINDERS: 'apna_v2_reminders',
  INITIALIZED: 'apna_v2_initialized',
  // Preserved module keys
  SAVINGS_MAPS: 'apna_v2_savings_maps',
  APP_SETTINGS: 'apna_v2_app_settings',
  SECURITY_SETTINGS: 'apna_v2_security_settings',
  PRIVACY_AGREED: 'apna_v2_privacy_agreed',
  PRIVACY_AGREED_AT: 'apna_v2_privacy_agreed_at',
  ADMIN_CREDENTIAL: 'apna_v2_admin_cred',
  // Business Section keys (additive only)
  BUSINESS_ENTRIES: 'apna_v2_business_entries',
  LOAN_REPAYMENTS: 'apna_v2_loan_repayments',
  // Onboarding & Auth preference keys (additive only)
  ONBOARDING_COMPLETED: 'apna_v2_onboarding_completed',
  AUTH_SESSION: 'apna_v2_auth_session',
  // Tracking Categories (additive only)
  GOAL_CATEGORIES: 'apna_v2_goal_categories',
  // Home Hisab & Email Accounts (additive only)
  HOME_HISAB_ENTRIES: 'apna_v2_home_hisab_entries',
  EMAIL_ACCOUNTS: 'apna_v2_email_accounts',
  // Persistent brute-force throttles (mirrored offline, excluded from backup export/restore)
  PIN_THROTTLE: PIN_THROTTLE_STORAGE_KEY,
};

export const ALL_SYNC_KEYS = Object.values(KEYS);

const VALID_LANGUAGES = new Set<string>(SUPPORTED_LANGUAGES.map((l) => l.code));
const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB safety limit
const ENCRYPTED_BACKUP_FORMAT = 'apna-encrypted-backup-v1';
const BACKUP_KDF_ITERATIONS = 120_000;

function normalizeLanguageCode(raw: unknown): LanguageCode | null {
  if (typeof raw === 'string' && VALID_LANGUAGES.has(raw)) {
    return raw as LanguageCode;
  }
  return null;
}

function safeJsonParse<T>(raw: string): T {
  return JSON.parse(raw, (key, value) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return undefined;
    }
    return value;
  }) as T;
}

function isSafeImageDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2_000_000) return undefined;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function readRawItem(key: string): string | null {
  try {
    if (isEncryptedStorageKey(key)) {
      return readSecureStorageItem(key);
    }
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeRawItem(key: string, value: string): boolean {
  try {
    if (isEncryptedStorageKey(key)) {
      return writeSecureStorageItem(key, value);
    }
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, value);
    const readBack = localStorage.getItem(key);
    if (readBack !== value) return false;
    void mirrorKeyToOfflineDb(key, value);
    return true;
  } catch {
    return false;
  }
}

function removeRawItem(key: string): void {
  try {
    if (isEncryptedStorageKey(key)) {
      removeSecureStorageItem(key);
      return;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
    void removeKeyFromOfflineDb(key);
  } catch {
    // Ignore deletion errors
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = readRawItem(key);
    if (!raw) return fallback;
    return safeJsonParse<T>(raw);
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): boolean {
  try {
    const serialized = JSON.stringify(value);
    return writeRawItem(key, serialized);
  } catch {
    return false;
  }
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getDefaultPresetGoals(): SavingsGoal[] {
  const today = getTodayIso();
  const target = addMonthsIso(today, 12);
  const now = Date.now();
  return [
    {
      id: 'goal_saving_money',
      name: 'SAVING MONEY',
      subtitle: 'Aam Bachat',
      category: 'GENERAL',
      targetAmount: 0,
      startDate: today,
      targetDate: target,
      isDefaultPreset: true,
      createdAt: now,
    },
    {
      id: 'goal_emergency_fund',
      name: 'EMERGENCY FUND',
      subtitle: 'Mushkil Waqt Ke Liye',
      category: 'EMERGENCY',
      targetAmount: 0,
      startDate: today,
      targetDate: target,
      isDefaultPreset: true,
      createdAt: now + 1,
    },
    {
      id: 'goal_education',
      name: 'EDUCATION',
      subtitle: 'Bachon Ki Parhai',
      category: 'CHILDREN_EDUCATION',
      targetAmount: 0,
      startDate: today,
      targetDate: target,
      isDefaultPreset: true,
      createdAt: now + 2,
    },
    {
      id: 'goal_visit',
      name: 'VISIT',
      subtitle: 'Kahin Janay Ke Liye',
      category: 'TRAVEL',
      targetAmount: 0,
      startDate: today,
      targetDate: target,
      isDefaultPreset: true,
      createdAt: now + 3,
    },
    {
      id: 'goal_hajj_umrah',
      name: 'HAJJ / UMRAH',
      subtitle: 'Muqaddas Safar',
      category: 'HAJJ',
      targetAmount: 0,
      startDate: today,
      targetDate: target,
      isDefaultPreset: true,
      createdAt: now + 4,
    },
  ];
}

export function initializeStoreIfNeeded(): void {
  if (readRawItem(KEYS.INITIALIZED) === 'true') return;
  const okProfile = writeJson<UserProfile>(KEYS.PROFILE, {
    id: 'user_local',
    name: 'Apna Hisab User',
    email: '',
    phone: '',
  });
  const okGoals = writeJson<SavingsGoal[]>(KEYS.GOALS, getDefaultPresetGoals());
  const okEntries = writeJson<SavingsEntry[]>(KEYS.ENTRIES, []);
  if (okProfile && okGoals && okEntries) {
    writeRawItem(KEYS.INITIALIZED, 'true');
  }
}

export function getUserProfile(): UserProfile {
  initializeStoreIfNeeded();
  const parsed = readJson<UserProfile>(KEYS.PROFILE, {
    id: 'user_local',
    name: 'Apna Hisab User',
    email: '',
    phone: '',
  });
  const safePhoto = isSafeImageDataUrl(parsed?.photoDataUrl);
  return {
    id: typeof parsed?.id === 'string' && parsed.id.trim() ? parsed.id.trim() : 'user_local',
    name:
      typeof parsed?.name === 'string' && parsed.name.trim()
        ? parsed.name.trim()
        : 'Apna Hisab User',
    email: typeof parsed?.email === 'string' ? parsed.email : '',
    phone: typeof parsed?.phone === 'string' ? parsed.phone : '',
    ...(safePhoto ? { photoDataUrl: safePhoto } : {}),
  };
}

export function saveUserProfile(profile: UserProfile): void {
  const safePhoto = isSafeImageDataUrl(profile.photoDataUrl);
  writeJson(KEYS.PROFILE, {
    ...profile,
    photoDataUrl: safePhoto,
  });
}

export function getGoals(): SavingsGoal[] {
  initializeStoreIfNeeded();
  const stored = readJson<SavingsGoal[]>(KEYS.GOALS, getDefaultPresetGoals());
  const rawValid = Array.isArray(stored)
    ? stored.filter(
        (g): g is SavingsGoal =>
          Boolean(
            g &&
              typeof g.id === 'string' &&
              g.id.trim() &&
              typeof g.name === 'string' &&
              !HIDDEN_OR_REMOVED_GOAL_IDS.has(g.id)
          )
      )
    : getDefaultPresetGoals();
  const seenIds = new Set<string>();
  const valid: SavingsGoal[] = [];
  for (const goal of rawValid) {
    if (seenIds.has(goal.id)) continue;
    seenIds.add(goal.id);
    valid.push(goal);
  }
  if (!valid.some((g) => g.id === 'goal_saving_money')) {
    const savingMoneyPreset = getDefaultPresetGoals().find(
      (g) => g.id === 'goal_saving_money'
    );
    if (savingMoneyPreset) {
      return [savingMoneyPreset, ...valid];
    }
  }
  return valid;
}

export function saveGoals(goals: SavingsGoal[]): boolean {
  return writeJson(KEYS.GOALS, goals);
}

export function getGoalCategories(): GoalTrackingCategory[] {
  const stored = readJson<GoalTrackingCategory[]>(KEYS.GOAL_CATEGORIES, []);
  if (!Array.isArray(stored)) return [];
  const valid: GoalTrackingCategory[] = [];
  const seenIds = new Set<string>();
  for (const item of stored) {
    if (!item || typeof item.id !== 'string' || typeof item.name !== 'string' || !item.name.trim()) {
      continue;
    }
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    valid.push({
      id: item.id,
      name: item.name.trim(),
      ...(typeof item.targetAmount === 'number' && Number.isFinite(item.targetAmount) && item.targetAmount > 0
        ? { targetAmount: item.targetAmount }
        : {}),
      ...(typeof item.goalId === 'string' && item.goalId.trim() ? { goalId: item.goalId.trim() } : {}),
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
    });
    if (valid.length >= 4) break;
  }
  return valid;
}

export function saveGoalCategories(categories: GoalTrackingCategory[]): boolean {
  return writeJson(KEYS.GOAL_CATEGORIES, categories.slice(0, 4));
}

export function getEntries(): SavingsEntry[] {
  initializeStoreIfNeeded();
  const raw = readJson<SavingsEntry[]>(KEYS.ENTRIES, []);
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const unique: SavingsEntry[] = [];
  for (const item of raw) {
    if (
      !item ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      typeof item.goalId !== 'string' ||
      !item.goalId.trim() ||
      typeof item.amount !== 'number' ||
      !Number.isFinite(item.amount) ||
      item.amount <= 0 ||
      typeof item.date !== 'string'
    ) {
      continue;
    }
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    unique.push(item);
  }
  return unique.sort((a, b) =>
    b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt
  );
}

export function saveEntries(entries: SavingsEntry[]): boolean {
  return writeJson(KEYS.ENTRIES, entries);
}

export function getReminderSettings(): ReminderSettings {
  return readJson<ReminderSettings>(KEYS.REMINDERS, {
    enabled: true,
    frequency: 'DAILY',
    time: '20:00',
    slot: 'SHAAM',
  });
}

export function saveReminderSettings(settings: ReminderSettings): void {
  writeJson(KEYS.REMINDERS, settings);
}

function sanitizeSavingsBoxes(rawBoxes: unknown[]): SavingsMapBox[] {
  const sanitized: SavingsMapBox[] = [];
  const seenBoxIds = new Set<string>();
  for (const box of rawBoxes) {
    if (!box || typeof box !== 'object') continue;
    const b = box as Record<string, unknown>;
    const amount = typeof b.amount === 'number' ? b.amount : Number(b.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const id = typeof b.id === 'string' && b.id.trim() ? b.id : createId('box');
    if (seenBoxIds.has(id)) continue;
    seenBoxIds.add(id);
    sanitized.push({
      id,
      index:
        typeof b.index === 'number' && Number.isInteger(b.index) && b.index > 0
          ? b.index
          : sanitized.length + 1,
      amount,
      completed: b.completed === true,
      ...(typeof b.completedAt === 'number' && Number.isFinite(b.completedAt)
        ? { completedAt: b.completedAt }
        : {}),
    });
  }
  return sanitized;
}

/* ---- Module 1: Flexible Savings Maps ---- */
export function getSavingsMaps(): SavingsMap[] {
  const raw = readJson<SavingsMap[]>(KEYS.SAVINGS_MAPS, []);
  if (!Array.isArray(raw)) return [];
  const seenMapIds = new Set<string>();
  const unique: SavingsMap[] = [];
  for (const m of raw) {
    if (
      !m ||
      typeof m.id !== 'string' ||
      !m.id.trim() ||
      typeof m.title !== 'string' ||
      typeof m.targetAmount !== 'number' ||
      !Number.isFinite(m.targetAmount) ||
      m.targetAmount < 0 ||
      !Array.isArray(m.boxes)
    ) {
      continue;
    }
    if (seenMapIds.has(m.id)) continue;
    seenMapIds.add(m.id);
    unique.push({
      ...m,
      boxes: sanitizeSavingsBoxes(m.boxes),
    });
  }
  return unique.sort((a, b) => b.createdAt - a.createdAt);
}

export function saveSavingsMaps(maps: SavingsMap[]): void {
  writeJson(KEYS.SAVINGS_MAPS, maps);
}

/* ---- Business Section: Business Entries & Loan Repayments ---- */
export function getBusinessEntries(): BusinessEntry[] {
  const raw = readJson<BusinessEntry[]>(KEYS.BUSINESS_ENTRIES, []);
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const unique: BusinessEntry[] = [];
  for (const item of raw) {
    if (
      !item ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      typeof item.tool !== 'string' ||
      !item.answers ||
      typeof item.answers !== 'object'
    ) {
      continue;
    }
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    unique.push(item);
  }
  return unique.sort((a, b) => b.createdAt - a.createdAt);
}

export function saveBusinessEntries(entries: BusinessEntry[]): boolean {
  return writeJson(KEYS.BUSINESS_ENTRIES, entries);
}

export function getLoanRepayments(): LoanRepayment[] {
  const raw = readJson<LoanRepayment[]>(KEYS.LOAN_REPAYMENTS, []);
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const unique: LoanRepayment[] = [];
  for (const r of raw) {
    if (
      !r ||
      typeof r.id !== 'string' ||
      !r.id.trim() ||
      typeof r.loanEntryId !== 'string' ||
      typeof r.amount !== 'number' ||
      !Number.isFinite(r.amount) ||
      r.amount <= 0
    ) {
      continue;
    }
    if (seenIds.has(r.id)) continue;
    seenIds.add(r.id);
    unique.push(r);
  }
  return unique.sort((a, b) => b.createdAt - a.createdAt);
}

export function saveLoanRepayments(repayments: LoanRepayment[]): boolean {
  return writeJson(KEYS.LOAN_REPAYMENTS, repayments);
}

/* ---- Home Hisab Transactions (Permanent Local Storage) ---- */
export function getHomeHisabEntries(): HomeHisabEntry[] {
  const raw = readJson<HomeHisabEntry[]>(KEYS.HOME_HISAB_ENTRIES, []);
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const unique: HomeHisabEntry[] = [];
  for (const item of raw) {
    if (
      !item ||
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      (item.type !== 'income' && item.type !== 'expense') ||
      typeof item.amount !== 'number' ||
      !Number.isFinite(item.amount) ||
      item.amount <= 0 ||
      typeof item.date !== 'string'
    ) {
      continue;
    }
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    unique.push(item);
  }
  return unique.sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt));
}

export function saveHomeHisabEntries(entries: HomeHisabEntry[]): boolean {
  return writeJson(KEYS.HOME_HISAB_ENTRIES, entries);
}

/* ---- Email & Password Local Accounts (PBKDF2-HMAC-SHA256) ---- */
export function getEmailAccounts(): EmailAccountRecord[] {
  const raw = readJson<EmailAccountRecord[]>(KEYS.EMAIL_ACCOUNTS, []);
  return Array.isArray(raw) ? raw : [];
}

export async function registerEmailAccount(payload: {
  email: string;
  password: string;
  name?: string;
}): Promise<{ ok: true; account: EmailAccountRecord } | { ok: false; error: string }> {
  const normalizedEmail = payload.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (!payload.password || payload.password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }
  const existing = getEmailAccounts();
  if (existing.some((acc) => acc.email === normalizedEmail)) {
    return { ok: false, error: 'An account with this email already exists. Please sign in.' };
  }
  const salt = generateSalt();
  const hash = await hashSecret(payload.password, salt);
  const displayName = payload.name?.trim() || normalizedEmail.split('@')[0];
  const account: EmailAccountRecord = {
    email: normalizedEmail,
    name: displayName,
    passwordHash: hash,
    passwordSalt: salt,
    createdAt: Date.now(),
  };
  const saved = writeJson(KEYS.EMAIL_ACCOUNTS, [...existing, account]);
  if (!saved) {
    return { ok: false, error: 'Unable to save account locally.' };
  }
  return { ok: true, account };
}

export async function verifyEmailAccount(payload: {
  email: string;
  password: string;
}): Promise<{ ok: true; account: EmailAccountRecord } | { ok: false; error: string }> {
  const throttleNow = getPinThrottleStatus(Date.now(), EMAIL_THROTTLE_STORAGE_KEY);
  if (!throttleNow.allowed) {
    return {
      ok: false,
      error: `Too many failed sign-in attempts. Wait ${formatCooldownDuration(throttleNow.remainingMs)}.`,
    };
  }

  const normalizedEmail = payload.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  const accounts = getEmailAccounts();
  const matched = accounts.find((acc) => acc.email === normalizedEmail);
  if (!matched) {
    // Perform a dummy PBKDF2 hash/verify operation to avoid timing discrepancy & prevent account enumeration
    await verifySecret(
      payload.password || 'dummy',
      '00000000000000000000000000000000',
      'pbkdf2$120000$0000000000000000000000000000000000000000000000000000000000000000'
    );
    const nextStatus = recordFailedPinAttempt(Date.now(), EMAIL_THROTTLE_STORAGE_KEY);
    return {
      ok: false,
      error:
        nextStatus.remainingMs > 0
          ? `Too many failed sign-in attempts. Locked for ${formatCooldownDuration(nextStatus.remainingMs)}.`
          : 'Incorrect email or password.',
    };
  }
  const valid = await verifySecret(payload.password, matched.passwordSalt, matched.passwordHash);
  if (!valid) {
    const nextStatus = recordFailedPinAttempt(Date.now(), EMAIL_THROTTLE_STORAGE_KEY);
    return {
      ok: false,
      error:
        nextStatus.remainingMs > 0
          ? `Too many failed sign-in attempts. Locked for ${formatCooldownDuration(nextStatus.remainingMs)}.`
          : 'Incorrect email or password.',
    };
  }
  resetPinThrottle(EMAIL_THROTTLE_STORAGE_KEY);
  if (needsHashUpgrade(matched.passwordHash)) {
    try {
      const upgradedSalt = generateSalt();
      const upgradedHash = await hashSecret(payload.password, upgradedSalt);
      const upgradedAccount: EmailAccountRecord = {
        ...matched,
        passwordSalt: upgradedSalt,
        passwordHash: upgradedHash,
      };
      const updatedList = accounts.map((acc) =>
        acc.email === normalizedEmail ? upgradedAccount : acc
      );
      writeJson(KEYS.EMAIL_ACCOUNTS, updatedList);
      return { ok: true, account: upgradedAccount };
    } catch {
      return { ok: true, account: matched };
    }
  }
  return { ok: true, account: matched };
}

/* ---- Module 3: Simple Settings (with Auto Language Detection + Country/Currency) ---- */
export function getAppSettings(): AppSettings {
  const detected = detectDeviceLanguage();
  try {
    const raw = readRawItem(KEYS.APP_SETTINGS);
    if (!raw) {
      setActiveCurrencyAndCountry(DEFAULT_CURRENCY_CODE, DEFAULT_COUNTRY_CODE);
      return {
        language: detected,
        languageExplicit: false,
        soundEnabled: true,
        passwordHash: '',
        passwordSalt: '',
        countryCode: DEFAULT_COUNTRY_CODE,
        currencyCode: DEFAULT_CURRENCY_CODE,
        currencyManuallySelected: false,
        hideBalanceOnLaunch: true,
        uiScale: 'standard',
      };
    }
    const parsed = safeJsonParse<Partial<AppSettings>>(raw);
    const validSavedLang = normalizeLanguageCode(parsed.language);
    const language =
      parsed.languageExplicit && validSavedLang ? validSavedLang : detected;
    const countryCode = parsed.countryCode
      ? getCountryOption(parsed.countryCode).countryCode
      : DEFAULT_COUNTRY_CODE;
    const currencyCode = parsed.currencyCode
      ? getCurrencyOption(parsed.currencyCode).currencyCode
      : getCountryOption(countryCode).currencyCode;
    const uiScale: 'standard' | 'comfortable' =
      parsed.uiScale === 'comfortable' ? 'comfortable' : 'standard';
    setActiveCurrencyAndCountry(currencyCode, countryCode);
    return {
      language,
      languageExplicit: Boolean(parsed.languageExplicit),
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      passwordHash: typeof parsed.passwordHash === 'string' ? parsed.passwordHash : '',
      passwordSalt: typeof parsed.passwordSalt === 'string' ? parsed.passwordSalt : '',
      countryCode,
      currencyCode,
      currencyManuallySelected: Boolean(parsed.currencyManuallySelected),
      hideBalanceOnLaunch:
        typeof parsed.hideBalanceOnLaunch === 'boolean' ? parsed.hideBalanceOnLaunch : true,
      uiScale,
    };
  } catch {
    setActiveCurrencyAndCountry(DEFAULT_CURRENCY_CODE, DEFAULT_COUNTRY_CODE);
    return {
      language: detected,
      languageExplicit: false,
      soundEnabled: true,
      passwordHash: '',
      passwordSalt: '',
      countryCode: DEFAULT_COUNTRY_CODE,
      currencyCode: DEFAULT_CURRENCY_CODE,
      currencyManuallySelected: false,
      hideBalanceOnLaunch: true,
      uiScale: 'standard',
    };
  }
}

export function saveAppSettings(settings: AppSettings): void {
  const countryCode = settings.countryCode
    ? getCountryOption(settings.countryCode).countryCode
    : DEFAULT_COUNTRY_CODE;
  const currencyCode = settings.currencyCode
    ? getCurrencyOption(settings.currencyCode).currencyCode
    : getCountryOption(countryCode).currencyCode;
  const currencyManuallySelected = Boolean(settings.currencyManuallySelected);
  const uiScale: 'standard' | 'comfortable' =
    settings.uiScale === 'comfortable' ? 'comfortable' : 'standard';
  const hideBalanceOnLaunch =
    typeof settings.hideBalanceOnLaunch === 'boolean' ? settings.hideBalanceOnLaunch : true;
  setActiveCurrencyAndCountry(currencyCode, countryCode);
  writeJson(KEYS.APP_SETTINGS, {
    ...settings,
    countryCode,
    currencyCode,
    currencyManuallySelected,
    hideBalanceOnLaunch,
    uiScale,
  });
}

/* ---- Onboarding & Auth Session Persistence ---- */
export function hasCompletedOnboarding(): boolean {
  return readRawItem(KEYS.ONBOARDING_COMPLETED) === 'true';
}

export function setCompletedOnboarding(completed: boolean): void {
  writeRawItem(KEYS.ONBOARDING_COMPLETED, completed ? 'true' : 'false');
}

export function getAuthSession(): AuthSessionRecord | null {
  try {
    const raw = readRawItem(KEYS.AUTH_SESSION);
    if (!raw) return null;
    const parsed = safeJsonParse<Partial<AuthSessionRecord>>(raw);
    if (!parsed || typeof parsed.mode !== 'string' || typeof parsed.signedInAt !== 'string') {
      return null;
    }
    if (
      typeof parsed.expiresAt === 'number' &&
      Number.isFinite(parsed.expiresAt) &&
      Date.now() > parsed.expiresAt
    ) {
      removeRawItem(KEYS.AUTH_SESSION);
      return null;
    }
    return parsed as AuthSessionRecord;
  } catch {
    return null;
  }
}

export function saveAuthSession(session: AuthSessionRecord | null): void {
  if (!session) {
    removeRawItem(KEYS.AUTH_SESSION);
    return;
  }
  writeJson(KEYS.AUTH_SESSION, session);
}

/* ---- Module 4: Security & Privacy Consent ---- */
export function getSecuritySettings(): SecuritySettings {
  return readJson<SecuritySettings>(KEYS.SECURITY_SETTINGS, {
    pinEnabled: false,
    pinHash: '',
    pinSalt: '',
    biometricEnabled: false,
  });
}

export function saveSecuritySettings(settings: SecuritySettings): boolean {
  return writeJson(KEYS.SECURITY_SETTINGS, settings);
}

export function hasAgreedToPrivacyWelcome(): boolean {
  return readRawItem(KEYS.PRIVACY_AGREED) === 'true';
}

export function getPrivacyAgreedAt(): string | null {
  return readRawItem(KEYS.PRIVACY_AGREED_AT);
}

export function setAgreedToPrivacyWelcome(): void {
  const nowIso = new Date().toISOString();
  writeRawItem(KEYS.PRIVACY_AGREED, 'true');
  writeRawItem(KEYS.PRIVACY_AGREED_AT, nowIso);
}

/* ---- Module 4E: Master Admin Credential (PBKDF2-HMAC-SHA256 hash only) ---- */
export interface AdminCredentialRecord {
  email: string;
  passcodeHash: string;
  passcodeSalt: string;
}

export function getAdminCredential(): AdminCredentialRecord | null {
  return readJson<AdminCredentialRecord | null>(KEYS.ADMIN_CREDENTIAL, null);
}

export function saveAdminCredential(record: AdminCredentialRecord): void {
  writeJson(KEYS.ADMIN_CREDENTIAL, record);
}

/* ---- Backup & Restore (Integrity-checked & Optional AES-256-GCM Encrypted Backups) ---- */
function buildBackupPayloadObject(): Record<string, unknown> {
  const appSettings = getAppSettings();
  return {
    app: 'Apna Hisab Plus',
    version: 5,
    exportedAt: new Date().toISOString(),
    profile: getUserProfile(),
    goals: getGoals(),
    goalCategories: getGoalCategories(),
    entries: getEntries(),
    reminders: getReminderSettings(),
    savingsMaps: getSavingsMaps(),
    businessEntries: getBusinessEntries(),
    loanRepayments: getLoanRepayments(),
    homeHisabEntries: getHomeHisabEntries(),
    appSettings: {
      language: appSettings.language,
      languageExplicit: appSettings.languageExplicit,
      soundEnabled: appSettings.soundEnabled,
      countryCode: appSettings.countryCode,
      currencyCode: appSettings.currencyCode,
      currencyManuallySelected: Boolean(appSettings.currencyManuallySelected),
      hideBalanceOnLaunch:
        typeof appSettings.hideBalanceOnLaunch === 'boolean'
          ? appSettings.hideBalanceOnLaunch
          : true,
      uiScale: appSettings.uiScale === 'comfortable' ? 'comfortable' : 'standard',
    },
  };
}

async function computeBackupCanonicalDigest(payload: Record<string, unknown>): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('WebCrypto SHA-256 is required for backup integrity hashing.');
  }
  const clone: Record<string, unknown> = { ...payload };
  delete clone.integritySha256;
  const canonical = JSON.stringify(clone);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function exportBackupJson(): string {
  return JSON.stringify(buildBackupPayloadObject(), null, 2);
}

export async function exportBackupJsonWithIntegrity(): Promise<string> {
  const payload = buildBackupPayloadObject();
  const integritySha256 = await computeBackupCanonicalDigest(payload);
  return JSON.stringify({ ...payload, integritySha256 }, null, 2);
}

async function deriveBackupAesKey(passphrase: string, saltBytes: Uint8Array, iterations: number): Promise<CryptoKey> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('WebCrypto encryption is unavailable on this device.');
  }
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const saltCopy = new Uint8Array(saltBytes.byteLength);
  saltCopy.set(saltBytes);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltCopy.buffer,
      iterations,
      hash: 'SHA-256',
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function exportEncryptedBackupJson(passphrase: string): Promise<string> {
  if (!passphrase || passphrase.length < 6) {
    throw new Error('Backup passphrase must be at least 6 characters.');
  }
  const innerJson = await exportBackupJsonWithIntegrity();
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);

  const aesKey = await deriveBackupAesKey(passphrase, salt, BACKUP_KDF_ITERATIONS);
  const encoded = new TextEncoder().encode(innerJson);
  const plainCopy = new Uint8Array(encoded.byteLength);
  plainCopy.set(encoded);
  const ivCopy = new Uint8Array(iv.byteLength);
  ivCopy.set(iv);

  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivCopy.buffer },
    aesKey,
    plainCopy.buffer
  );

  return JSON.stringify(
    {
      app: 'Apna Hisab Plus',
      format: ENCRYPTED_BACKUP_FORMAT,
      kdf: 'PBKDF2-SHA256',
      iterations: BACKUP_KDF_ITERATIONS,
      salt: bytesToBase64Url(salt),
      iv: bytesToBase64Url(iv),
      ciphertext: bytesToBase64Url(new Uint8Array(cipherBuf)),
    },
    null,
    2
  );
}

export function isEncryptedBackupJson(rawText: string): boolean {
  try {
    if (!rawText || rawText.length > MAX_BACKUP_BYTES) return false;
    const parsed = safeJsonParse<Record<string, unknown>>(rawText);
    return (
      parsed?.format === ENCRYPTED_BACKUP_FORMAT &&
      typeof parsed.salt === 'string' &&
      typeof parsed.iv === 'string' &&
      typeof parsed.ciphertext === 'string'
    );
  } catch {
    return false;
  }
}

export async function decryptEncryptedBackupJson(
  rawText: string,
  passphrase: string
): Promise<{ ok: true; jsonText: string } | { ok: false; error: string }> {
  if (!passphrase) {
    return { ok: false, error: 'Please enter the backup passphrase to decrypt.' };
  }
  if (!rawText || rawText.length > MAX_BACKUP_BYTES) {
    return { ok: false, error: 'Backup file exceeds safe size limits or is empty.' };
  }
  try {
    const parsed = safeJsonParse<Record<string, unknown>>(rawText);
    if (
      parsed?.format !== ENCRYPTED_BACKUP_FORMAT ||
      typeof parsed.salt !== 'string' ||
      typeof parsed.iv !== 'string' ||
      typeof parsed.ciphertext !== 'string'
    ) {
      return { ok: false, error: 'Invalid encrypted Apna Hisab Plus backup envelope.' };
    }
    const iterations =
      typeof parsed.iterations === 'number' &&
      Number.isInteger(parsed.iterations) &&
      parsed.iterations >= 50_000 &&
      parsed.iterations <= 1_000_000
        ? parsed.iterations
        : BACKUP_KDF_ITERATIONS;

    const salt = base64UrlToBytes(parsed.salt);
    const iv = base64UrlToBytes(parsed.iv);
    const ct = base64UrlToBytes(parsed.ciphertext);
    if (salt.length < 12 || iv.length !== 12 || ct.length < 16) {
      return { ok: false, error: 'Corrupted encrypted backup header.' };
    }

    const key = await deriveBackupAesKey(passphrase, salt, iterations);
    const ivCopy = new Uint8Array(iv.byteLength);
    ivCopy.set(iv);
    const ctCopy = new Uint8Array(ct.byteLength);
    ctCopy.set(ct);

    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivCopy.buffer },
      key,
      ctCopy.buffer
    );
    return { ok: true, jsonText: new TextDecoder().decode(plainBuf) };
  } catch {
    return {
      ok: false,
      error: 'Incorrect backup passphrase or corrupted/tampered encrypted backup.',
    };
  }
}

const VALID_CATEGORIES = new Set<GoalCategory>([
  'GENERAL',
  'EMERGENCY',
  'DAUGHTER_WEDDING',
  'CHILDREN_EDUCATION',
  'TRAVEL',
  'HAJJ',
  'UMRAH',
]);

const VALID_BUSINESS_TOOLS = new Set<BusinessToolType>([
  'earning',
  'expense',
  'profit',
  'loan_given',
  'loan_taken',
  'cash_in_hand',
]);

const VALID_BUSINESS_QUESTION_KEYS: BusinessQuestionKey[] = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'];

function sanitizeIsoDate(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

function sanitizeBusinessAnswers(raw: unknown): BusinessAnswers {
  const clean: BusinessAnswers = {};
  if (!raw || typeof raw !== 'object') return clean;
  const obj = raw as Record<string, unknown>;
  for (const key of VALID_BUSINESS_QUESTION_KEYS) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) {
      clean[key] = val.trim().slice(0, 500);
    }
  }
  return clean;
}

export interface BackupPreviewSummary {
  app: string;
  exportedAt: string | null;
  goalsCount: number;
  categoriesCount: number;
  entriesCount: number;
  savingsMapsCount: number;
  businessEntriesCount: number;
  loanRepaymentsCount: number;
  homeHisabCount: number;
  includesProfile: boolean;
  totalItems: number;
}

interface ParsedBackupBundle {
  summary: BackupPreviewSummary;
  goals: SavingsGoal[];
  goalCategories: GoalTrackingCategory[];
  entries: SavingsEntry[];
  savingsMaps: SavingsMap[] | null;
  businessEntries: BusinessEntry[] | null;
  loanRepayments: LoanRepayment[] | null;
  homeHisabEntries: HomeHisabEntry[] | null;
  profile: UserProfile | null;
  reminders: ReminderSettings | null;
  appSettings: Partial<AppSettings> | null;
  integritySha256?: string;
  rawParsedObject: Record<string, unknown>;
}

function parseAndValidateBackup(
  jsonText: string
): { ok: true; bundle: ParsedBackupBundle } | { ok: false; error: string } {
  try {
    if (!jsonText || !jsonText.trim()) {
      return { ok: false, error: 'Backup file is empty.' };
    }
    if (jsonText.length > MAX_BACKUP_BYTES) {
      return { ok: false, error: 'Backup file exceeds the maximum allowed size (5 MB).' };
    }
    const parsed = safeJsonParse<Record<string, unknown>>(jsonText);
    const appName = parsed?.app;
    const validAppHeader =
      appName === 'APNA' || appName === 'Apna Hisab' || appName === 'Apna Hisab Plus';
    if (!validAppHeader || !Array.isArray(parsed.goals) || !Array.isArray(parsed.entries)) {
      return {
        ok: false,
        error: 'Invalid Apna Hisab Plus backup file. Please select a valid backup.',
      };
    }

    const oldToNewGoalId = new Map<string, string>();
    const importedGoals: SavingsGoal[] = [];

    for (const rawGoal of parsed.goals) {
      if (!rawGoal || typeof rawGoal !== 'object') continue;
      const g = rawGoal as Record<string, unknown>;
      if (typeof g.name !== 'string' || !g.name.trim()) continue;
      const rawId = typeof g.id === 'string' && g.id.trim() ? g.id.trim() : '';
      if (rawId && HIDDEN_OR_REMOVED_GOAL_IDS.has(rawId)) continue;
      const newGoalId = rawId || createId('goal');
      if (rawId && oldToNewGoalId.has(rawId)) continue;
      if (rawId) {
        oldToNewGoalId.set(rawId, newGoalId);
      }
      importedGoals.push({
        id: newGoalId,
        name: g.name.trim(),
        subtitle: typeof g.subtitle === 'string' ? g.subtitle : 'Aam Bachat',
        category: VALID_CATEGORIES.has(g.category as GoalCategory)
          ? (g.category as GoalCategory)
          : 'GENERAL',
        targetAmount:
          typeof g.targetAmount === 'number' && Number.isFinite(g.targetAmount) && g.targetAmount > 0
            ? g.targetAmount
            : 0,
        startDate: typeof g.startDate === 'string' ? g.startDate : getTodayIso(),
        targetDate:
          typeof g.targetDate === 'string' ? g.targetDate : addMonthsIso(getTodayIso(), 12),
        isDefaultPreset: Boolean(g.isDefaultPreset),
        ...(g.status === 'active' || g.status === 'paused' || g.status === 'completed'
          ? { status: g.status }
          : {}),
        createdAt: typeof g.createdAt === 'number' ? g.createdAt : Date.now(),
      });
    }

    const oldToNewCatId = new Map<string, string>();
    const importedCategories: GoalTrackingCategory[] = [];
    if (Array.isArray(parsed.goalCategories)) {
      for (const rawCat of parsed.goalCategories) {
        if (!rawCat || typeof rawCat !== 'object') continue;
        const c = rawCat as Record<string, unknown>;
        if (typeof c.name !== 'string' || !c.name.trim()) continue;
        if (importedCategories.length >= 4) break;
        const rawCatId = typeof c.id === 'string' && c.id.trim() ? c.id.trim() : '';
        const newCatId = rawCatId || createId('cat');
        if (rawCatId) {
          oldToNewCatId.set(rawCatId, newCatId);
        }
        const mappedLinkedGoalId =
          typeof c.goalId === 'string' ? oldToNewGoalId.get(c.goalId) : undefined;
        importedCategories.push({
          id: newCatId,
          name: c.name.trim(),
          ...(typeof c.targetAmount === 'number' && Number.isFinite(c.targetAmount) && c.targetAmount > 0
            ? { targetAmount: c.targetAmount }
            : {}),
          ...(mappedLinkedGoalId ? { goalId: mappedLinkedGoalId } : {}),
          createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
          updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : Date.now(),
        });
      }
    }

    const importedEntries: SavingsEntry[] = [];
    const seenEntryIds = new Set<string>();
    for (const rawEntry of parsed.entries) {
      if (!rawEntry || typeof rawEntry !== 'object') continue;
      const e = rawEntry as Record<string, unknown>;
      const rawGoalId = typeof e.goalId === 'string' ? e.goalId : '';
      // Map only to goals that exist in the backup so orphaned/deprecated entries never create ghost balances
      const mappedGoalId = oldToNewGoalId.get(rawGoalId);
      const amount = Number(e.amount);
      if (!mappedGoalId || !Number.isFinite(amount) || amount <= 0) continue;
      const entryId =
        typeof e.id === 'string' && e.id.trim() ? e.id.trim() : createId('ent');
      if (seenEntryIds.has(entryId)) continue;
      seenEntryIds.add(entryId);
      const mappedCatId =
        typeof e.categoryId === 'string'
          ? oldToNewCatId.get(e.categoryId) ?? e.categoryId
          : undefined;
      const mappedSourceGoalId =
        typeof e.sourceGoalId === 'string' ? oldToNewGoalId.get(e.sourceGoalId) : undefined;
      importedEntries.push({
        id: entryId,
        goalId: mappedGoalId,
        ...(mappedCatId ? { categoryId: mappedCatId } : {}),
        ...(typeof e.transferPairId === 'string' ? { transferPairId: e.transferPairId } : {}),
        ...(mappedSourceGoalId ? { sourceGoalId: mappedSourceGoalId } : {}),
        amount,
        date: sanitizeIsoDate(e.date, getTodayIso()),
        notes: typeof e.notes === 'string' ? e.notes.slice(0, 500) : '',
        ...(e.kind === 'withdraw' ? { kind: 'withdraw' as const } : {}),
        createdAt: typeof e.createdAt === 'number' ? e.createdAt : Date.now(),
      });
    }

    const seenMapIds = new Set<string>();
    const savingsMaps: SavingsMap[] | null = Array.isArray(parsed.savingsMaps)
      ? parsed.savingsMaps
          .filter(
            (m: unknown): m is SavingsMap =>
              Boolean(
                m &&
                  typeof m === 'object' &&
                  typeof (m as SavingsMap).title === 'string' &&
                  Array.isArray((m as SavingsMap).boxes)
              )
          )
          .map((m) => ({
            id: typeof m.id === 'string' && m.id.trim() ? m.id.trim() : createId('map'),
            title: m.title.trim().slice(0, 120) || 'Savings Map',
            targetAmount:
              typeof m.targetAmount === 'number' && Number.isFinite(m.targetAmount) && m.targetAmount > 0
                ? m.targetAmount
                : 0,
            durationDays:
              typeof m.durationDays === 'number' && Number.isInteger(m.durationDays) && m.durationDays > 0
                ? Math.min(m.durationDays, 3650)
                : 30,
            startDate: sanitizeIsoDate(m.startDate, getTodayIso()),
            endDate: sanitizeIsoDate(m.endDate, addMonthsIso(getTodayIso(), 1)),
            boxes: sanitizeSavingsBoxes(m.boxes.slice(0, 5000)),
            createdAt: typeof m.createdAt === 'number' ? m.createdAt : Date.now(),
          }))
          .filter((m) => {
            if (seenMapIds.has(m.id)) return false;
            seenMapIds.add(m.id);
            return true;
          })
      : null;

    const seenBizIds = new Set<string>();
    const businessEntries: BusinessEntry[] | null = Array.isArray(parsed.businessEntries)
      ? parsed.businessEntries
          .filter((b: unknown): b is Record<string, unknown> =>
            Boolean(
              b &&
                typeof b === 'object' &&
                VALID_BUSINESS_TOOLS.has((b as { tool?: unknown }).tool as BusinessToolType) &&
                typeof (b as { answers?: unknown }).answers === 'object' &&
                (b as { answers?: unknown }).answers !== null
            )
          )
          .map((b) => {
            const now = Date.now();
            return {
              id: typeof b.id === 'string' && b.id.trim() ? b.id.trim() : createId('biz'),
              tool: b.tool as BusinessToolType,
              answers: sanitizeBusinessAnswers(b.answers),
              autoDate: sanitizeIsoDate(b.autoDate, getTodayIso()),
              createdAt: typeof b.createdAt === 'number' && Number.isFinite(b.createdAt) ? b.createdAt : now,
              updatedAt: typeof b.updatedAt === 'number' && Number.isFinite(b.updatedAt) ? b.updatedAt : now,
            };
          })
          .filter((b) => {
            if (seenBizIds.has(b.id)) return false;
            seenBizIds.add(b.id);
            return true;
          })
      : null;

    const seenRepayIds = new Set<string>();
    const loanRepayments: LoanRepayment[] | null = Array.isArray(parsed.loanRepayments)
      ? parsed.loanRepayments
          .filter(
            (r: unknown): r is LoanRepayment =>
              Boolean(
                r &&
                  typeof r === 'object' &&
                  typeof (r as LoanRepayment).loanEntryId === 'string' &&
                  Number.isFinite((r as LoanRepayment).amount) &&
                  (r as LoanRepayment).amount > 0
              )
          )
          .map((r) => ({
            ...r,
            id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : createId('rep'),
            date: sanitizeIsoDate(r.date, getTodayIso()),
            partyName: typeof r.partyName === 'string' ? r.partyName.slice(0, 120) : '',
            ...(typeof r.notes === 'string' ? { notes: r.notes.slice(0, 500) } : {}),
          }))
          .filter((r) => {
            if (seenRepayIds.has(r.id)) return false;
            seenRepayIds.add(r.id);
            return true;
          })
      : null;

    const seenHomeHisabIds = new Set<string>();
    const homeHisabEntries: HomeHisabEntry[] | null = Array.isArray(parsed.homeHisabEntries)
      ? parsed.homeHisabEntries
          .filter(
            (h: unknown): h is HomeHisabEntry =>
              Boolean(
                h &&
                  typeof h === 'object' &&
                  ((h as HomeHisabEntry).type === 'income' ||
                    (h as HomeHisabEntry).type === 'expense') &&
                  Number.isFinite((h as HomeHisabEntry).amount) &&
                  (h as HomeHisabEntry).amount > 0 &&
                  typeof (h as HomeHisabEntry).date === 'string'
              )
          )
          .map((h) => ({
            ...h,
            id: typeof h.id === 'string' && h.id.trim() ? h.id.trim() : createId('hh'),
            partyOrItem:
              typeof h.partyOrItem === 'string' ? h.partyOrItem.trim().slice(0, 200) : 'Item',
            date: sanitizeIsoDate(h.date, getTodayIso()),
          }))
          .filter((h) => {
            if (seenHomeHisabIds.has(h.id)) return false;
            seenHomeHisabIds.add(h.id);
            return true;
          })
      : null;

    let profile: UserProfile | null = null;
    if (parsed.profile && typeof parsed.profile === 'object') {
      const p = parsed.profile as Record<string, unknown>;
      if (typeof p.name === 'string') {
        profile = {
          id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : 'user_local',
          name: p.name.trim() || 'Apna Hisab User',
          email: typeof p.email === 'string' ? p.email : '',
          phone: typeof p.phone === 'string' ? p.phone : '',
          photoDataUrl: isSafeImageDataUrl(p.photoDataUrl),
        };
      }
    }

    let reminders: ReminderSettings | null = null;
    if (parsed.reminders && typeof parsed.reminders === 'object') {
      const r = parsed.reminders as Record<string, unknown>;
      if (typeof r.enabled === 'boolean') {
        reminders = {
          enabled: r.enabled,
          frequency: (r.frequency as ReminderSettings['frequency']) || 'DAILY',
          time: typeof r.time === 'string' ? r.time : '20:00',
          slot: (r.slot as ReminderSettings['slot']) || 'SHAAM',
        };
      }
    }

    // Explicitly exclude credentials/hashes/PINs even if modified backup JSON tries to inject them
    let importedAppSettings: Partial<AppSettings> | null = null;
    if (parsed.appSettings && typeof parsed.appSettings === 'object') {
      const s = parsed.appSettings as Record<string, unknown>;
      const restoredLang = normalizeLanguageCode(s.language);
      importedAppSettings = {
        ...(restoredLang ? { language: restoredLang } : {}),
        ...(typeof s.languageExplicit === 'boolean'
          ? { languageExplicit: s.languageExplicit }
          : restoredLang
            ? { languageExplicit: true }
            : {}),
        ...(typeof s.soundEnabled === 'boolean' ? { soundEnabled: s.soundEnabled } : {}),
        ...(typeof s.countryCode === 'string' ? { countryCode: s.countryCode } : {}),
        ...(typeof s.currencyCode === 'string' ? { currencyCode: s.currencyCode } : {}),
        ...(typeof s.currencyManuallySelected === 'boolean'
          ? { currencyManuallySelected: s.currencyManuallySelected }
          : {}),
        ...(typeof s.hideBalanceOnLaunch === 'boolean'
          ? { hideBalanceOnLaunch: s.hideBalanceOnLaunch }
          : {}),
        ...(s.uiScale === 'comfortable' || s.uiScale === 'standard'
          ? { uiScale: s.uiScale }
          : {}),
      };
    }

    const finalGoals = importedGoals.length > 0 ? importedGoals : getDefaultPresetGoals();
    const goalsCount = finalGoals.length;
    const categoriesCount = importedCategories.length;
    const entriesCount = importedEntries.length;
    const savingsMapsCount = savingsMaps?.length ?? 0;
    const businessEntriesCount = businessEntries?.length ?? 0;
    const loanRepaymentsCount = loanRepayments?.length ?? 0;
    const homeHisabCount = homeHisabEntries?.length ?? 0;
    const totalItems =
      goalsCount +
      categoriesCount +
      entriesCount +
      savingsMapsCount +
      businessEntriesCount +
      loanRepaymentsCount +
      homeHisabCount;

    const integritySha256 =
      typeof parsed.integritySha256 === 'string' ? parsed.integritySha256.trim().toLowerCase() : undefined;

    return {
      ok: true,
      bundle: {
        summary: {
          app: String(appName),
          exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
          goalsCount,
          categoriesCount,
          entriesCount,
          savingsMapsCount,
          businessEntriesCount,
          loanRepaymentsCount,
          homeHisabCount,
          includesProfile: Boolean(profile),
          totalItems,
        },
        goals: finalGoals,
        goalCategories: importedCategories,
        entries: importedEntries,
        savingsMaps,
        businessEntries,
        loanRepayments,
        homeHisabEntries,
        profile,
        reminders,
        appSettings: importedAppSettings,
        ...(integritySha256 ? { integritySha256 } : {}),
        rawParsedObject: parsed,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to parse backup JSON file.',
    };
  }
}

export function inspectBackupJson(
  jsonText: string
): { ok: true; summary: BackupPreviewSummary } | { ok: false; error: string } {
  const parsed = parseAndValidateBackup(jsonText);
  if (!parsed.ok) return parsed;
  return { ok: true, summary: parsed.bundle.summary };
}

export async function inspectBackupInput(
  rawText: string,
  passphrase?: string
): Promise<{ ok: true; summary: BackupPreviewSummary; resolvedJson: string } | { ok: false; error: string }> {
  let jsonText = rawText;
  if (isEncryptedBackupJson(rawText)) {
    const dec = await decryptEncryptedBackupJson(rawText, passphrase ?? '');
    if (!dec.ok) return dec;
    jsonText = dec.jsonText;
  }

  const parsed = parseAndValidateBackup(jsonText);
  if (!parsed.ok) return parsed;

  if (parsed.bundle.integritySha256) {
    const expected = await computeBackupCanonicalDigest(parsed.bundle.rawParsedObject);
    if (expected !== parsed.bundle.integritySha256) {
      return {
        ok: false,
        error: 'Backup integrity check failed. File may be corrupted or modified.',
      };
    }
  }

  return { ok: true, summary: parsed.bundle.summary, resolvedJson: jsonText };
}

function applyBackupBundleAtomically(
  bundle: ParsedBackupBundle
): { ok: true; count: number } | { ok: false; error: string } {
  const keysToSnapshot = [
    KEYS.GOALS,
    KEYS.GOAL_CATEGORIES,
    KEYS.ENTRIES,
    KEYS.SAVINGS_MAPS,
    KEYS.BUSINESS_ENTRIES,
    KEYS.LOAN_REPAYMENTS,
    KEYS.HOME_HISAB_ENTRIES,
    KEYS.PROFILE,
    KEYS.REMINDERS,
    KEYS.APP_SETTINGS,
    KEYS.INITIALIZED,
  ];
  const rollbackSnapshot = new Map<string, string | null>();
  for (const key of keysToSnapshot) {
    rollbackSnapshot.set(key, readRawItem(key));
  }

  const rollback = () => {
    for (const [key, prev] of rollbackSnapshot.entries()) {
      try {
        if (prev === null) {
          removeRawItem(key);
        } else {
          writeRawItem(key, prev);
        }
      } catch {
        // Best-effort rollback
      }
    }
  };

  try {
    const writes: boolean[] = [];

    if (bundle.savingsMaps !== null) {
      writes.push(writeJson(KEYS.SAVINGS_MAPS, bundle.savingsMaps));
    }
    if (bundle.businessEntries !== null) {
      writes.push(writeJson(KEYS.BUSINESS_ENTRIES, bundle.businessEntries));
    }
    if (bundle.loanRepayments !== null) {
      writes.push(writeJson(KEYS.LOAN_REPAYMENTS, bundle.loanRepayments));
    }
    if (bundle.homeHisabEntries !== null) {
      writes.push(writeJson(KEYS.HOME_HISAB_ENTRIES, bundle.homeHisabEntries));
    }
    if (bundle.profile) {
      writes.push(writeJson(KEYS.PROFILE, bundle.profile));
    }
    if (bundle.reminders) {
      writes.push(writeJson(KEYS.REMINDERS, bundle.reminders));
    }
    if (bundle.appSettings) {
      const prev = getAppSettings();
      const mergedSettings: AppSettings = {
        ...prev,
        ...bundle.appSettings,
        // Never alter stored passwordHash / passwordSalt via JSON restore
        passwordHash: prev.passwordHash,
        passwordSalt: prev.passwordSalt,
      };
      const countryCode = mergedSettings.countryCode
        ? getCountryOption(mergedSettings.countryCode).countryCode
        : DEFAULT_COUNTRY_CODE;
      const currencyCode = mergedSettings.currencyCode
        ? getCurrencyOption(mergedSettings.currencyCode).currencyCode
        : getCountryOption(countryCode).currencyCode;
      setActiveCurrencyAndCountry(currencyCode, countryCode);
      writes.push(
        writeJson(KEYS.APP_SETTINGS, {
          ...mergedSettings,
          countryCode,
          currencyCode,
        })
      );
    }

    writes.push(writeJson(KEYS.GOALS, bundle.goals));
    writes.push(writeJson(KEYS.GOAL_CATEGORIES, bundle.goalCategories.slice(0, 4)));
    writes.push(writeJson(KEYS.ENTRIES, bundle.entries));

    if (writes.some((ok) => !ok)) {
      rollback();
      return {
        ok: false,
        error: 'Unable to write restored backup safely. Previous records preserved.',
      };
    }

    writeRawItem(KEYS.INITIALIZED, 'true');

    return {
      ok: true,
      count: bundle.summary.totalItems,
    };
  } catch (err) {
    rollback();
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to restore backup JSON safely.',
    };
  }
}

export function importBackupJson(
  jsonText: string
): { ok: true; count: number } | { ok: false; error: string } {
  const parsed = parseAndValidateBackup(jsonText);
  if (!parsed.ok) return parsed;
  return applyBackupBundleAtomically(parsed.bundle);
}

export async function importBackupInput(
  rawText: string,
  passphrase?: string
): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const inspected = await inspectBackupInput(rawText, passphrase);
  if (!inspected.ok) return inspected;
  const parsed = parseAndValidateBackup(inspected.resolvedJson);
  if (!parsed.ok) return parsed;
  const applied = applyBackupBundleAtomically(parsed.bundle);
  if (applied.ok) {
    await flushEncryptedWrites();
  }
  return applied;
}

export async function resetAllData(): Promise<void> {
  rotateStorageEpoch();
  await flushEncryptedWrites();
  await clearAllOfflineDbData();
  saveUserProfile({
    id: 'user_local',
    name: 'Apna Hisab User',
    email: '',
    phone: '',
  });
  saveGoals(getDefaultPresetGoals());
  saveGoalCategories([]);
  saveEntries([]);
  saveSavingsMaps([]);
  saveBusinessEntries([]);
  saveLoanRepayments([]);
  saveHomeHisabEntries([]);
  writeRawItem(KEYS.INITIALIZED, 'true');
  await flushEncryptedWrites();
}

export async function deleteAccountAndData(options: {
  deleteFinancialRecords: boolean;
  accountEmail?: string | null;
}): Promise<void> {
  const normalizedTarget = options.accountEmail?.trim().toLowerCase() ?? '';

  if (options.deleteFinancialRecords) {
    for (const key of ALL_SYNC_KEYS) {
      removeRawItem(key);
    }
    removeRawItem(PASSWORD_THROTTLE_STORAGE_KEY);
    removeRawItem(ADMIN_THROTTLE_STORAGE_KEY);
    removeRawItem(EMAIL_THROTTLE_STORAGE_KEY);
    try {
      localStorage.removeItem('apna_last_reminder_open_day');
      localStorage.removeItem('apna_last_reminder_slot_key');
    } catch {
      // Ignore storage deletion failures
    }
    await clearLocalBiometricCredential();
    await clearAllOfflineDbData();
    await clearVaultKeystoreData();
    return;
  }

  // Delete account / sign-in credentials on this device while preserving financial ledger records
  saveAuthSession(null);

  if (normalizedTarget) {
    const remainingAccounts = getEmailAccounts().filter(
      (acc) => acc.email.toLowerCase() !== normalizedTarget
    );
    writeJson(KEYS.EMAIL_ACCOUNTS, remainingAccounts);
  }

  const currentProfile = getUserProfile();
  saveUserProfile({
    ...currentProfile,
    email: '',
    photoDataUrl: undefined,
  });

  const currentSettings = getAppSettings();
  saveAppSettings({
    ...currentSettings,
    passwordHash: '',
    passwordSalt: '',
  });
}
