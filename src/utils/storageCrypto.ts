import { Capacitor, registerPlugin } from '@capacitor/core';
import { base64UrlToBytes, bytesToBase64Url } from './crypto';
import { mirrorKeyToOfflineDb, removeKeyFromOfflineDb } from './offlineSync';

interface ApnaVaultKeyPlugin {
  isVaultReady(): Promise<{ ready: boolean; hardwareProtected: boolean }>;
  sealRecord(options: { plaintext: string }): Promise<{ envelope: string; hardwareProtected: boolean }>;
  unsealRecords(options: {
    records: Record<string, string>;
  }): Promise<{
    plaintexts: Record<string, string>;
    tampered: string[];
    migratedKeys: string[];
    hardwareProtected: boolean;
  }>;
  clearVaultKey(): Promise<{ cleared: boolean }>;
}

const ApnaVaultKey = registerPlugin<ApnaVaultKeyPlugin>('ApnaVaultKey');

const KEYSTORE_DB_NAME = 'apna_hisab_keystore_db';
const KEYSTORE_STORE_NAME = 'vault_keys';
const KEYSTORE_RECORD_ID = 'primary_aes_gcm_v1';

export interface EncryptedEnvelopeV1 {
  __apna_enc: 1;
  alg: 'AES-GCM';
  iv: string;
  ct: string;
}

export interface EncryptedEnvelopeV2 {
  __apna_enc: 2;
  alg: 'AES-GCM';
  iv: string;
  ct: string;
}

export type EncryptedEnvelope = EncryptedEnvelopeV1 | EncryptedEnvelopeV2;

export const ENCRYPTED_STORAGE_KEYS = [
  'apna_v2_profile',
  'apna_v2_goals',
  'apna_v2_goal_categories',
  'apna_v2_entries',
  'apna_v2_savings_maps',
  'apna_v2_business_entries',
  'apna_v2_loan_repayments',
  'apna_v2_home_hisab_entries',
  'apna_v2_reminders',
  'apna_v2_app_settings',
  'apna_v2_security_settings',
  'apna_v2_auth_session',
  'apna_v2_email_accounts',
  'apna_v2_admin_cred',
  'apna_v2_pin_throttle',
  'apna_v2_pwd_throttle',
  'apna_v2_admin_throttle',
  'apna_v2_email_throttle',
] as const;

const ENCRYPTED_KEY_SET = new Set<string>(ENCRYPTED_STORAGE_KEYS);

let activeCryptoKey: CryptoKey | null = null;
let nativeVaultReady = false;
let storageEncryptionError: string | null = null;
let vaultKeyPersistenceMode:
  | 'uninitialized'
  | 'native'
  | 'indexeddb'
  | 'ephemeral'
  | 'unavailable' = 'uninitialized';

const plaintextCache = new Map<string, string>();
const tamperedKeys = new Set<string>();
const writeQueueByKey = new Map<string, Promise<void>>();
let writeFailureCallback: ((key: string, err: unknown) => void) | null = null;

function isNativeAndroid(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      Capacitor.isNativePlatform() &&
      Capacitor.getPlatform() === 'android'
    );
  } catch {
    return false;
  }
}

function getSubtle(): SubtleCrypto | null {
  return typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function openKeystoreDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(KEYSTORE_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(KEYSTORE_STORE_NAME)) {
          db.createObjectStore(KEYSTORE_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function hasAnyExistingEncryptedRecords(): boolean {
  if (typeof localStorage === 'undefined') return false;
  for (const key of ENCRYPTED_STORAGE_KEYS) {
    try {
      if (isEncryptedEnvelopeString(localStorage.getItem(key))) {
        return true;
      }
    } catch {
      // Ignore read exception
    }
  }
  return false;
}

async function getOrCreateWebNonExtractableKey(): Promise<CryptoKey | null> {
  const subtle = getSubtle();
  if (!subtle) {
    vaultKeyPersistenceMode = 'unavailable';
    storageEncryptionError =
      'Secure WebCrypto AES-GCM encryption is unavailable in this environment. Financial writes are disabled to prevent plaintext exposure.';
    return null;
  }

  const db = await openKeystoreDb();
  if (db) {
    try {
      const existing = await new Promise<CryptoKey | null>((resolve) => {
        const tx = db.transaction(KEYSTORE_STORE_NAME, 'readonly');
        const req = tx.objectStore(KEYSTORE_STORE_NAME).get(KEYSTORE_RECORD_ID);
        req.onsuccess = () => {
          const rec = req.result as { id: string; key?: CryptoKey } | undefined;
          resolve(rec?.key ?? null);
        };
        req.onerror = () => resolve(null);
      });
      if (existing) {
        vaultKeyPersistenceMode = 'indexeddb';
        return existing;
      }

      const generated = await subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false, // non-extractable: key bytes cannot be exported by JS
        ['encrypt', 'decrypt']
      );

      const persisted = await new Promise<boolean>((resolve) => {
        const tx = db.transaction(KEYSTORE_STORE_NAME, 'readwrite');
        tx.objectStore(KEYSTORE_STORE_NAME).put({ id: KEYSTORE_RECORD_ID, key: generated });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      });

      if (persisted) {
        vaultKeyPersistenceMode = 'indexeddb';
        return generated;
      }
    } catch {
      // Fall through to strict persistence checks below
    }
  }

  // If IndexedDB key persistence is blocked while existing encrypted records exist on disk,
  // fail closed so existing encrypted user data is never marked tampered or overwritten.
  if (hasAnyExistingEncryptedRecords()) {
    vaultKeyPersistenceMode = 'unavailable';
    storageEncryptionError =
      'Persistent IndexedDB key storage is unavailable while encrypted records exist. Financial writes are disabled to preserve existing data.';
    return null;
  }

  // Fresh session without IndexedDB (e.g. private/incognito browsing): still require AES-256-GCM (never plaintext)
  try {
    vaultKeyPersistenceMode = 'ephemeral';
    return await subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  } catch {
    vaultKeyPersistenceMode = 'unavailable';
    storageEncryptionError =
      'Unable to generate an AES-256-GCM encryption key. Financial writes are disabled to prevent plaintext exposure.';
    return null;
  }
}

export function isVaultKeyPersistent(): boolean {
  return vaultKeyPersistenceMode === 'native' || vaultKeyPersistenceMode === 'indexeddb';
}

export function getVaultKeyPersistenceMode():
  | 'uninitialized'
  | 'native'
  | 'indexeddb'
  | 'ephemeral'
  | 'unavailable' {
  return vaultKeyPersistenceMode;
}

export function isStorageEncryptionAvailable(): boolean {
  return nativeVaultReady || Boolean(activeCryptoKey);
}

export function getStorageEncryptionError(): string | null {
  return storageEncryptionError;
}

export function isEncryptedEnvelopeString(raw: string | null): boolean {
  if (!raw || !raw.startsWith('{')) return false;
  try {
    const parsed = JSON.parse(raw) as Partial<EncryptedEnvelope>;
    return (
      (parsed.__apna_enc === 1 || parsed.__apna_enc === 2) &&
      parsed.alg === 'AES-GCM' &&
      typeof parsed.iv === 'string' &&
      typeof parsed.ct === 'string'
    );
  } catch {
    return false;
  }
}

export async function encryptPlaintextWithKey(
  key: CryptoKey,
  plaintext: string
): Promise<string> {
  const subtle = getSubtle();
  if (!subtle) {
    throw new Error('WebCrypto AES-GCM is required.');
  }
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(encoded)
  );
  const envelope: EncryptedEnvelopeV1 = {
    __apna_enc: 1,
    alg: 'AES-GCM',
    iv: bytesToBase64Url(iv),
    ct: bytesToBase64Url(new Uint8Array(cipherBuf)),
  };
  return JSON.stringify(envelope);
}

export async function decryptEnvelopeWithKey(
  key: CryptoKey,
  rawEnvelope: string
): Promise<string> {
  const subtle = getSubtle();
  if (!subtle) {
    throw new Error('WebCrypto AES-GCM is required.');
  }
  const parsed = JSON.parse(rawEnvelope) as Partial<EncryptedEnvelope>;
  if (
    (parsed.__apna_enc !== 1 && parsed.__apna_enc !== 2) ||
    parsed.alg !== 'AES-GCM' ||
    typeof parsed.iv !== 'string' ||
    typeof parsed.ct !== 'string'
  ) {
    throw new Error('Invalid encrypted storage envelope.');
  }
  const iv = base64UrlToBytes(parsed.iv);
  const ct = base64UrlToBytes(parsed.ct);
  if (iv.length !== 12 || ct.length < 16) {
    throw new Error('Malformed AES-GCM parameters.');
  }
  const plainBuf = await subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(ct)
  );
  return new TextDecoder().decode(plainBuf);
}

async function sealPlaintextForAtRest(plaintext: string): Promise<string> {
  if (nativeVaultReady && !activeCryptoKey) {
    const res = await ApnaVaultKey.sealRecord({ plaintext });
    if (!res?.envelope || !isEncryptedEnvelopeString(res.envelope)) {
      throw new Error('Native AndroidKeyStore encryption failed to produce a valid AES-GCM envelope.');
    }
    return res.envelope;
  }

  if (activeCryptoKey) {
    return encryptPlaintextWithKey(activeCryptoKey, plaintext);
  }

  // Strict fail-closed policy: never downgrade or emit plaintext for protected keys
  throw new Error(
    storageEncryptionError ||
      'Storage encryption is unavailable. Refusing to write unencrypted sensitive records.'
  );
}

function enqueueKeyPersist(key: string, plaintext: string | null): void {
  const prev = writeQueueByKey.get(key) ?? Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(async () => {
      if (plaintext === null) {
        localStorage.removeItem(key);
        await removeKeyFromOfflineDb(key);
        return;
      }

      const encrypted = await sealPlaintextForAtRest(plaintext);
      localStorage.setItem(key, encrypted);
      const verify = localStorage.getItem(key);
      if (verify !== encrypted) {
        throw new Error(`Storage read-back verification failed for ${key}`);
      }
      await mirrorKeyToOfflineDb(key, encrypted);
    })
    .catch((err) => {
      if (!storageEncryptionError && err instanceof Error && err.message) {
        storageEncryptionError = err.message;
      }
      writeFailureCallback?.(key, err);
    });
  writeQueueByKey.set(key, next);
}

export function onEncryptedWriteFailure(cb: ((key: string, err: unknown) => void) | null): void {
  writeFailureCallback = cb;
}

export async function flushEncryptedWrites(): Promise<void> {
  await Promise.all(Array.from(writeQueueByKey.values()));
}

/**
 * Initializes native AndroidKeyStore bridge encryption (on Android) or non-extractable WebCrypto
 * AES-256-GCM storage key (on Web) before UI mounts.
 * Fail-closed: never writes plaintext when encryption is unavailable, and preserves tampered records.
 */
export async function initEncryptedStorage(customKey?: CryptoKey): Promise<void> {
  plaintextCache.clear();
  tamperedKeys.clear();
  activeCryptoKey = null;
  nativeVaultReady = false;
  storageEncryptionError = null;
  vaultKeyPersistenceMode = 'uninitialized';

  if (isNativeAndroid() && !customKey) {
    try {
      const readiness = await ApnaVaultKey.isVaultReady();
      if (readiness?.ready) {
        nativeVaultReady = true;
        vaultKeyPersistenceMode = 'native';
      } else {
        vaultKeyPersistenceMode = 'unavailable';
        storageEncryptionError =
          'AndroidKeyStore encryption hardware could not be initialized. Sensitive writes are blocked to protect your financial records.';
      }
    } catch {
      vaultKeyPersistenceMode = 'unavailable';
      storageEncryptionError =
        'AndroidKeyStore vault service is unavailable. Sensitive writes are blocked to protect your financial records.';
    }

    if (typeof localStorage === 'undefined') return;

    const encryptedBatch: Record<string, string> = {};
    const legacyPlaintextKeys: Array<{ key: string; raw: string }> = [];

    for (const key of ENCRYPTED_STORAGE_KEYS) {
      let raw: string | null = null;
      try {
        raw = localStorage.getItem(key);
      } catch {
        raw = null;
      }
      if (!raw) continue;

      if (isEncryptedEnvelopeString(raw)) {
        if (!nativeVaultReady) {
          tamperedKeys.add(key);
        } else {
          encryptedBatch[key] = raw;
        }
      } else {
        // Preserve readable legacy JSON record in memory and encrypt natively at rest if vault is ready
        plaintextCache.set(key, raw);
        legacyPlaintextKeys.push({ key, raw });
      }
    }

    if (nativeVaultReady && Object.keys(encryptedBatch).length > 0) {
      try {
        const unsealed = await ApnaVaultKey.unsealRecords({ records: encryptedBatch });
        if (unsealed?.plaintexts) {
          for (const [key, plain] of Object.entries(unsealed.plaintexts)) {
            if (typeof plain === 'string') {
              plaintextCache.set(key, plain);
            }
          }
        }
        if (Array.isArray(unsealed?.tampered)) {
          for (const badKey of unsealed.tampered) {
            tamperedKeys.add(badKey);
          }
        }
        // Upgrade any legacy v1 DEK-wrapped records into native AndroidKeyStore v2 envelopes
        if (Array.isArray(unsealed?.migratedKeys)) {
          for (const migratedKey of unsealed.migratedKeys) {
            const plain = plaintextCache.get(migratedKey);
            if (typeof plain === 'string') {
              enqueueKeyPersist(migratedKey, plain);
            }
          }
        }
      } catch {
        for (const key of Object.keys(encryptedBatch)) {
          tamperedKeys.add(key);
        }
        storageEncryptionError =
          'Unable to decrypt AndroidKeyStore records safely. Existing stored data has been preserved untouched.';
      }
    }

    if (nativeVaultReady) {
      for (const item of legacyPlaintextKeys) {
        enqueueKeyPersist(item.key, item.raw);
      }
      await flushEncryptedWrites();
    }
    return;
  }

  activeCryptoKey = customKey ?? (await getOrCreateWebNonExtractableKey());
  if (customKey) {
    vaultKeyPersistenceMode = 'indexeddb';
  }

  if (typeof localStorage === 'undefined') return;

  for (const key of ENCRYPTED_STORAGE_KEYS) {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      raw = null;
    }
    if (!raw) continue;

    if (isEncryptedEnvelopeString(raw)) {
      if (!activeCryptoKey) {
        tamperedKeys.add(key);
        continue;
      }
      try {
        const plain = await decryptEnvelopeWithKey(activeCryptoKey, raw);
        plaintextCache.set(key, plain);
      } catch {
        // Tampered ciphertext or key mismatch: fail closed without overwriting stored record
        tamperedKeys.add(key);
      }
    } else {
      // Legacy plaintext JSON record: preserve in memory and encrypt at rest cleanly when key available
      plaintextCache.set(key, raw);
      if (activeCryptoKey) {
        enqueueKeyPersist(key, raw);
      }
    }
  }

  await flushEncryptedWrites();
}

export function isEncryptedStorageKey(key: string): boolean {
  return ENCRYPTED_KEY_SET.has(key);
}

export function getTamperedStorageKeys(): string[] {
  return Array.from(tamperedKeys);
}

export function readSecureStorageItem(key: string): string | null {
  if (tamperedKeys.has(key)) {
    return null;
  }
  if (plaintextCache.has(key)) {
    return plaintextCache.get(key) ?? null;
  }
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  if (isEncryptedEnvelopeString(raw)) {
    // Wait for initEncryptedStorage decryption; never return raw ciphertext as plaintext JSON
    return null;
  }
  return raw;
}

export function writeSecureStorageItem(key: string, plaintext: string): boolean {
  if (typeof localStorage === 'undefined') return false;

  if (!ENCRYPTED_KEY_SET.has(key)) {
    tamperedKeys.delete(key);
    plaintextCache.set(key, plaintext);
    try {
      localStorage.setItem(key, plaintext);
      const ok = localStorage.getItem(key) === plaintext;
      if (ok) void mirrorKeyToOfflineDb(key, plaintext);
      return ok;
    } catch {
      return false;
    }
  }

  // Strict fail-closed check: refuse plaintext downgrade or overwriting when encryption key is unavailable
  if (!isStorageEncryptionAvailable()) {
    const reason =
      storageEncryptionError ||
      'Secure encryption is unavailable in this runtime. Financial records were not saved as plaintext.';
    storageEncryptionError = reason;
    writeFailureCallback?.(key, new Error(reason));
    return false;
  }

  tamperedKeys.delete(key);
  plaintextCache.set(key, plaintext);
  enqueueKeyPersist(key, plaintext);
  return true;
}

export function removeSecureStorageItem(key: string): void {
  plaintextCache.delete(key);
  tamperedKeys.delete(key);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore
    }
  }
  enqueueKeyPersist(key, null);
}

export async function clearVaultKeystoreData(): Promise<void> {
  plaintextCache.clear();
  tamperedKeys.clear();
  activeCryptoKey = null;
  nativeVaultReady = false;
  storageEncryptionError = null;
  vaultKeyPersistenceMode = 'uninitialized';
  writeQueueByKey.clear();

  if (isNativeAndroid()) {
    try {
      await ApnaVaultKey.clearVaultKey();
    } catch {
      // Best-effort cleanup
    }
  }

  const db = await openKeystoreDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(KEYSTORE_STORE_NAME, 'readwrite');
        tx.objectStore(KEYSTORE_STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}

export async function decodeSnapshotForRestore(raw: string): Promise<string | null> {
  if (!raw) return null;
  if (!isEncryptedEnvelopeString(raw)) {
    return raw;
  }
  if (nativeVaultReady && !activeCryptoKey) {
    try {
      const res = await ApnaVaultKey.unsealRecords({ records: { restore_probe: raw } });
      return typeof res?.plaintexts?.restore_probe === 'string'
        ? res.plaintexts.restore_probe
        : null;
    } catch {
      return null;
    }
  }
  if (!activeCryptoKey) return null;
  try {
    return await decryptEnvelopeWithKey(activeCryptoKey, raw);
  } catch {
    return null;
  }
}
