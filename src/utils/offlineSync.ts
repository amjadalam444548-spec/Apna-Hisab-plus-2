/**
 * Honest Offline-First Persistence & Local Backup Engine.
 * - Mirrors encrypted/non-sensitive localStorage records into IndexedDB (SNAPSHOT_STORE) with SHA-256 integrity & reset epoch.
 * - Enforces HTTPS for optional remote sync endpoints and validates restored keys against an explicit allowlist.
 * - Broadcasts updates across open browser tabs via BroadcastChannel.
 */

const DB_NAME = 'apna_hisab_offline_db';
const DB_VERSION = 2;
const SNAPSHOT_STORE = 'snapshots';
const QUEUE_STORE = 'sync_queue';
const LAST_SYNC_KEY = 'apna_hisab_last_synced_at';
const LAST_MIRROR_KEY = 'apna_hisab_last_mirrored_at';
const STORAGE_EPOCH_KEY = 'apna_v2_storage_epoch';
const EPOCH_RECORD_KEY = '__apna_storage_epoch__';
const CHANNEL_NAME = 'apna_hisab_sync_channel';

const ALLOWED_SNAPSHOT_KEYS = new Set<string>([
  'apna_v2_profile',
  'apna_v2_goals',
  'apna_v2_entries',
  'apna_v2_reminders',
  'apna_v2_initialized',
  'apna_v2_savings_maps',
  'apna_v2_app_settings',
  'apna_v2_security_settings',
  'apna_v2_privacy_agreed',
  'apna_v2_privacy_agreed_at',
  'apna_v2_admin_cred',
  'apna_v2_business_entries',
  'apna_v2_loan_repayments',
  'apna_v2_onboarding_completed',
  'apna_v2_auth_session',
  'apna_v2_goal_categories',
  'apna_v2_home_hisab_entries',
  'apna_v2_email_accounts',
  'apna_v2_pin_throttle',
  'apna_v2_pwd_throttle',
  'apna_v2_admin_throttle',
  'apna_v2_email_throttle',
]);

export type OfflineSyncMode = 'local_backup_only' | 'server_synced' | 'offline';

export interface SyncState {
  isOnline: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  localMirroredAt: string | null;
  mode: OfflineSyncMode;
  cloudSyncConfigured: boolean;
}

interface PendingMutation {
  id: string;
  entity: string;
  updatedAt: number;
}

interface SnapshotRecord {
  key: string;
  value: string;
  sha256?: string;
  epoch?: string;
  updatedAt: number;
}

function getStorageEpoch(): string {
  try {
    if (typeof localStorage === 'undefined') return 'default';
    let epoch = localStorage.getItem(STORAGE_EPOCH_KEY);
    if (!epoch) {
      epoch = `ep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(STORAGE_EPOCH_KEY, epoch);
    }
    return epoch;
  } catch {
    return 'default';
  }
}

export function rotateStorageEpoch(): string {
  const next = `ep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_EPOCH_KEY, next);
    }
  } catch {
    // Ignore storage failures
  }
  return next;
}

async function computeSha256Hex(text: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return '';
  }
  try {
    const encoded = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return '';
  }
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

export function validateHttpsSyncEndpoint(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (isPrivateOrLocalHostname(parsed.hostname)) return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function getConfiguredSyncEndpoint(): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const raw = env?.VITE_SYNC_ENDPOINT?.trim() ?? '';
    return validateHttpsSyncEndpoint(raw) ?? '';
  } catch {
    return '';
  }
}

export function isCloudSyncConfigured(): boolean {
  return Boolean(getConfiguredSyncEndpoint());
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
          db.createObjectStore(SNAPSHOT_STORE, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(QUEUE_STORE)) {
          db.createObjectStore(QUEUE_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function isValidSnapshotValueForKey(key: string, value: string): boolean {
  if (!ALLOWED_SNAPSHOT_KEYS.has(key) || typeof value !== 'string' || !value) {
    return false;
  }
  if (
    key === 'apna_v2_initialized' ||
    key === 'apna_v2_onboarding_completed' ||
    key === 'apna_v2_privacy_agreed'
  ) {
    return value === 'true' || value === 'false';
  }
  if (key === 'apna_v2_privacy_agreed_at') {
    return !Number.isNaN(Date.parse(value));
  }
  try {
    const parsed = JSON.parse(value);
    return parsed !== null && typeof parsed === 'object';
  } catch {
    return false;
  }
}

export async function mirrorKeyToOfflineDb(key: string, value: string): Promise<void> {
  if (!ALLOWED_SNAPSHOT_KEYS.has(key)) return;
  const db = await openOfflineDb();
  if (!db) return;
  try {
    const now = Date.now();
    const epoch = getStorageEpoch();
    const sha256 = value ? await computeSha256Hex(value) : '';
    const tx = db.transaction([SNAPSHOT_STORE, QUEUE_STORE], 'readwrite');
    const snapStore = tx.objectStore(SNAPSHOT_STORE);
    snapStore.put({ key: EPOCH_RECORD_KEY, value: epoch, epoch, updatedAt: now });
    if (value === '') {
      snapStore.delete(key);
    } else {
      const record: SnapshotRecord = {
        key,
        value,
        ...(sha256 ? { sha256 } : {}),
        epoch,
        updatedAt: now,
      };
      snapStore.put(record);
    }
    if (isCloudSyncConfigured() && typeof navigator !== 'undefined' && !navigator.onLine) {
      const item: PendingMutation = {
        id: key,
        entity: key,
        updatedAt: now,
      };
      tx.objectStore(QUEUE_STORE).put(item);
    }
  } catch {
    // Non-blocking mirror failure never blocks localStorage writes
  }
}

export async function removeKeyFromOfflineDb(key: string): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  try {
    const tx = db.transaction([SNAPSHOT_STORE, QUEUE_STORE], 'readwrite');
    tx.objectStore(SNAPSHOT_STORE).delete(key);
    tx.objectStore(QUEUE_STORE).delete(key);
  } catch {
    // Ignore storage cleanup errors
  }
}

export async function clearAllOfflineDbData(): Promise<void> {
  rotateStorageEpoch();
  try {
    localStorage.removeItem(LAST_SYNC_KEY);
    localStorage.removeItem(LAST_MIRROR_KEY);
  } catch {
    // Ignore
  }
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([SNAPSHOT_STORE, QUEUE_STORE], 'readwrite');
      tx.objectStore(SNAPSHOT_STORE).clear();
      tx.objectStore(QUEUE_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function restoreFromOfflineDbIfNeeded(keys: string[]): Promise<boolean> {
  const db = await openOfflineDb();
  if (!db) return false;

  const allowKeys = keys.filter((k) => ALLOWED_SNAPSHOT_KEYS.has(k));
  if (allowKeys.length === 0) return false;

  // Read local epoch if present — never let stale pre-reset or un-epoched IDB records resurrect
  let localEpoch: string | null = null;
  let hasInitializedFlag = false;
  let onboardingCompleted = false;
  try {
    if (typeof localStorage !== 'undefined') {
      localEpoch = localStorage.getItem(STORAGE_EPOCH_KEY);
      hasInitializedFlag = localStorage.getItem('apna_v2_initialized') === 'true';
      onboardingCompleted = localStorage.getItem('apna_v2_onboarding_completed') === 'true';
    }
  } catch {
    localEpoch = null;
  }

  const readRecord = (key: string): Promise<SnapshotRecord | undefined> =>
    new Promise((resolve) => {
      try {
        const tx = db.transaction(SNAPSHOT_STORE, 'readonly');
        const req = tx.objectStore(SNAPSHOT_STORE).get(key);
        req.onsuccess = () => resolve(req.result as SnapshotRecord | undefined);
        req.onerror = () => resolve(undefined);
      } catch {
        resolve(undefined);
      }
    });

  const epochRec = await readRecord(EPOCH_RECORD_KEY);
  const idbEpoch = epochRec?.value;

  if (localEpoch && idbEpoch && localEpoch !== idbEpoch) {
    // Local reset epoch is newer/different from IDB snapshot epoch -> refuse resurrection
    return false;
  }
  if (localEpoch && !idbEpoch) {
    // Local has an explicit epoch while IDB snapshot is un-epoched/legacy -> refuse stale data
    return false;
  }
  if ((hasInitializedFlag || onboardingCompleted) && !localEpoch && !idbEpoch) {
    // Existing initialized/onboarded storage with no epoch metadata -> refuse stale un-epoched IDB records
    return false;
  }

  let restoredAny = false;
  for (const k of allowKeys) {
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem(k)) {
        continue;
      }
      const rec = await readRecord(k);
      if (!rec || typeof rec.value !== 'string' || !rec.value) continue;

      if ((localEpoch || idbEpoch) && !rec.epoch) continue;
      if (localEpoch && rec.epoch && rec.epoch !== localEpoch) continue;
      if (idbEpoch && rec.epoch && rec.epoch !== idbEpoch) continue;
      if (!isValidSnapshotValueForKey(k, rec.value)) continue;

      if (rec.sha256) {
        const actualDigest = await computeSha256Hex(rec.value);
        if (actualDigest && actualDigest !== rec.sha256) {
          continue;
        }
      }

      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(k, rec.value);
        restoredAny = true;
      }
    } catch {
      // Skip invalid record
    }
  }

  if (restoredAny && !localEpoch && idbEpoch && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_EPOCH_KEY, idbEpoch);
    } catch {
      // Ignore
    }
  }

  return restoredAny;
}

export async function getPendingOfflineCount(): Promise<number> {
  if (!isCloudSyncConfigured()) return 0;
  const db = await openOfflineDb();
  if (!db) return 0;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(QUEUE_STORE, 'readonly');
      const req = tx.objectStore(QUEUE_STORE).count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

export async function syncOfflineRecordsNow(snapshotKeys: string[]): Promise<SyncState> {
  const isOnline =
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true;
  const syncEndpoint = getConfiguredSyncEndpoint();
  const cloudSyncConfigured = Boolean(syncEndpoint);
  const db = await openOfflineDb();
  const epoch = getStorageEpoch();

  let localMirroredAt: string | null =
    typeof localStorage !== 'undefined' ? localStorage.getItem(LAST_MIRROR_KEY) : null;

  if (db) {
    try {
      const recordsToWrite: SnapshotRecord[] = [
        { key: EPOCH_RECORD_KEY, value: epoch, epoch, updatedAt: Date.now() },
      ];
      const keysToDelete: string[] = [];

      for (const k of snapshotKeys) {
        if (!ALLOWED_SNAPSHOT_KEYS.has(k)) continue;
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null;
        if (raw !== null && raw !== '') {
          const sha256 = await computeSha256Hex(raw);
          recordsToWrite.push({
            key: k,
            value: raw,
            ...(sha256 ? { sha256 } : {}),
            epoch,
            updatedAt: Date.now(),
          });
        } else {
          keysToDelete.push(k);
        }
      }

      const tx = db.transaction([SNAPSHOT_STORE], 'readwrite');
      const snapStore = tx.objectStore(SNAPSHOT_STORE);
      for (const rec of recordsToWrite) snapStore.put(rec);
      for (const delKey of keysToDelete) snapStore.delete(delKey);

      localMirroredAt = new Date().toISOString();
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LAST_MIRROR_KEY, localMirroredAt);
      }
    } catch {
      // Preserve existing data safely
    }
  }

  let syncedAt: string | null =
    typeof localStorage !== 'undefined' ? localStorage.getItem(LAST_SYNC_KEY) : null;
  let mode: OfflineSyncMode = isOnline ? 'local_backup_only' : 'offline';

  if (isOnline && cloudSyncConfigured) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 10_000) : null;
    try {
      const payload: Record<string, string> = {};
      for (const k of snapshotKeys) {
        if (!ALLOWED_SNAPSHOT_KEYS.has(k)) continue;
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null;
        if (raw !== null) payload[k] = raw;
      }
      const bodyStr = JSON.stringify({
        epoch,
        snapshots: payload,
        updatedAt: new Date().toISOString(),
      });
      const payloadHash = await computeSha256Hex(bodyStr);
      const res = await fetch(syncEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(payloadHash ? { 'X-Payload-SHA256': payloadHash } : {}),
        },
        body: bodyStr,
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (res.ok) {
        if (db) {
          const clearTx = db.transaction([QUEUE_STORE], 'readwrite');
          clearTx.objectStore(QUEUE_STORE).clear();
        }
        syncedAt = new Date().toISOString();
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(LAST_SYNC_KEY, syncedAt);
        }
        mode = 'server_synced';
      }
    } catch {
      // Remote sync failed; keep QUEUE_STORE intact honestly
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  broadcastSyncUpdate();
  const pendingCount = await getPendingOfflineCount();

  return {
    isOnline,
    pendingCount,
    lastSyncedAt: syncedAt,
    localMirroredAt,
    mode,
    cloudSyncConfigured,
  };
}

export function broadcastSyncUpdate(): void {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.postMessage({ type: 'SYNC_UPDATED', at: Date.now() });
    ch.close();
  } catch {
    // Ignore unsupported environments
  }
}

export function subscribeCrossTabSync(onExternalUpdate: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  try {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = (event) => {
      if (event?.data?.type === 'SYNC_UPDATED') {
        onExternalUpdate();
      }
    };
    return () => ch.close();
  } catch {
    return () => {};
  }
}
