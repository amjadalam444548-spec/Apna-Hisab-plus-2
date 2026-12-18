import { Capacitor, registerPlugin } from '@capacitor/core';
import { SecuritySettings } from '../types/apna';

const PBKDF2_PREFIX = 'pbkdf2_sha256_v1';
const PBKDF2_ITERATIONS = 120000;

interface ApnaBiometricPlugin {
  isAvailable(): Promise<{
    available: boolean;
    strongBiometric: boolean;
    hasEnrolledCredential: boolean;
    reason?: string;
  }>;
  enroll(options?: {
    title?: string;
    subtitle?: string;
    negativeButtonText?: string;
  }): Promise<{
    enrolled: boolean;
    keyAlias?: string;
    hardwareBacked?: boolean;
    cancelled?: boolean;
    reason?: string;
  }>;
  authenticate(options?: {
    title?: string;
    subtitle?: string;
    negativeButtonText?: string;
  }): Promise<{
    verified: boolean;
    invalidated?: boolean;
    needsReenroll?: boolean;
    reason?: string;
  }>;
  clearCredential(): Promise<{ cleared: boolean }>;
}

const ApnaBiometric = registerPlugin<ApnaBiometricPlugin>('ApnaBiometric');

export interface BiometricRegistrationResult {
  credentialId: string;
  provider: 'android_keystore' | 'webauthn';
  publicKeySpki?: string;
  publicKeyAlg?: number;
}

export interface BiometricVerificationResult {
  verified: boolean;
  reason?: string;
  invalidated?: boolean;
  needsReenroll?: boolean;
}

function isNativeAndroidPlatform(): boolean {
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

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const b64 = padded + '='.repeat(padLen);
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function ecdsaDerToP1363(der: Uint8Array): Uint8Array | null {
  if (der.length < 8 || der[0] !== 0x30) return null;
  let offset = 2;
  if ((der[1] & 0x80) !== 0) {
    const lenBytes = der[1] & 0x7f;
    if (lenBytes === 0 || lenBytes > 2 || 2 + lenBytes >= der.length) return null;
    offset = 2 + lenBytes;
  }
  if (der[offset] !== 0x02) return null;
  const rLen = der[offset + 1];
  const rStart = offset + 2;
  if (rStart + rLen >= der.length) return null;
  const rBytes = der.slice(rStart, rStart + rLen);

  const sTagIdx = rStart + rLen;
  if (der[sTagIdx] !== 0x02) return null;
  const sLen = der[sTagIdx + 1];
  const sStart = sTagIdx + 2;
  if (sStart + sLen > der.length) return null;
  const sBytes = der.slice(sStart, sStart + sLen);

  const normalizeScalar = (src: Uint8Array): Uint8Array | null => {
    let trimmed = src;
    while (trimmed.length > 0 && trimmed[0] === 0x00) {
      trimmed = trimmed.slice(1);
    }
    if (trimmed.length > 32) return null;
    const out = new Uint8Array(32);
    out.set(trimmed, 32 - trimmed.length);
    return out;
  };

  const rNorm = normalizeScalar(rBytes);
  const sNorm = normalizeScalar(sBytes);
  if (!rNorm || !sNorm) return null;
  return concatBytes(rNorm, sNorm);
}

function timingSafeEqualString(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function requireSubtleCrypto(): SubtleCrypto {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure WebCrypto SubtleCrypto API is unavailable in this environment.');
  }
  return crypto.subtle;
}

export function generateSalt(): string {
  if (typeof crypto === 'undefined' || typeof crypto.getRandomValues !== 'function') {
    throw new Error('Secure WebCrypto random generator is unavailable in this environment.');
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function derivePbkdf2Hex(secret: string, salt: string, iterations: number): Promise<string> {
  const subtle = requireSubtleCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: encoder.encode(salt),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

async function hashLegacySha256(secret: string, salt: string): Promise<string> {
  const subtle = requireSubtleCrypto();
  const encoded = new TextEncoder().encode(`${salt}:${secret}`);
  const digest = await subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}

export async function hashSecret(secret: string, salt: string): Promise<string> {
  const hex = await derivePbkdf2Hex(secret, salt, PBKDF2_ITERATIONS);
  return `${PBKDF2_PREFIX}$${PBKDF2_ITERATIONS}$${hex}`;
}

export function needsHashUpgrade(storedHash?: string): boolean {
  if (!storedHash) return false;
  return !storedHash.startsWith(`${PBKDF2_PREFIX}$${PBKDF2_ITERATIONS}$`);
}

export async function verifySecret(
  candidate: string,
  salt: string,
  expectedHash: string
): Promise<boolean> {
  if (!expectedHash || !salt || !candidate) return false;

  if (expectedHash.startsWith(`${PBKDF2_PREFIX}$`)) {
    const parts = expectedHash.split('$');
    if (parts.length !== 3) return false;
    const iterations = Number(parts[1]);
    const expectedHex = parts[2]?.toLowerCase() ?? '';
    if (!Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) {
      return false;
    }
    if (!/^[0-9a-f]{64}$/.test(expectedHex)) return false;
    const computedHex = await derivePbkdf2Hex(candidate, salt, iterations);
    return timingSafeEqualString(computedHex, expectedHex);
  }

  // Legacy single-pass SHA-256 verification only (callers transparently re-hash on success)
  if (/^[0-9a-f]{64}$/i.test(expectedHash)) {
    const legacyHex = await hashLegacySha256(candidate, salt);
    return timingSafeEqualString(legacyHex, expectedHash.toLowerCase());
  }

  return false;
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function maskPhoneNumber(phone: string): string {
  const cleaned = phone.trim();
  if (!cleaned) return '03** ***0000';
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 6) return '*** ***';
  const start = digits.slice(0, 2);
  const end = digits.slice(-4);
  return `${start}** ***${end}`;
}

export function playSaveConfirmationSound(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc1.frequency.setValueAtTime(880, now + 0.09); // A5
    gain1.gain.setValueAtTime(0.14, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.34);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

export async function isBiometricSupported(): Promise<boolean> {
  if (isNativeAndroidPlatform()) {
    try {
      const res = await ApnaBiometric.isAvailable();
      return Boolean(res?.available && res?.strongBiometric);
    } catch {
      return false;
    }
  }
  try {
    if (
      typeof window === 'undefined' ||
      !window.PublicKeyCredential ||
      !PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable ||
      typeof crypto === 'undefined' ||
      !crypto.subtle
    ) {
      return false;
    }
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function registerLocalBiometric(
  userLabel: string
): Promise<BiometricRegistrationResult | null> {
  if (isNativeAndroidPlatform()) {
    try {
      const res = await ApnaBiometric.enroll({
        title: 'Enable Biometric Lock',
        subtitle: 'Verify your fingerprint to secure Apna Hisab Plus with AndroidKeyStore',
        negativeButtonText: 'Cancel',
      });
      if (res?.enrolled === true && res.hardwareBacked === true && res.keyAlias) {
        return {
          credentialId: res.keyAlias,
          provider: 'android_keystore',
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  try {
    if (
      typeof window === 'undefined' ||
      !window.PublicKeyCredential ||
      !navigator.credentials?.create ||
      !crypto.subtle
    ) {
      return null;
    }
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16);
    crypto.getRandomValues(userId);

    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'Apna Hisab Plus',
          id: window.location.hostname,
        },
        user: {
          id: userId,
          name: userLabel || 'apna-user',
          displayName: userLabel || 'Apna Hisab Plus User',
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },
          { alg: -257, type: 'public-key' },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        attestation: 'none',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!cred) return null;
    const response = cred.response as AuthenticatorAttestationResponse;
    const spkiBuffer =
      typeof response.getPublicKey === 'function' ? response.getPublicKey() : null;
    const publicKeyAlg =
      typeof response.getPublicKeyAlgorithm === 'function'
        ? response.getPublicKeyAlgorithm()
        : -7;

    if (!spkiBuffer || spkiBuffer.byteLength === 0) {
      // Fail closed if public key cannot be inspected for future cryptographic verification
      return null;
    }

    return {
      credentialId: cred.id,
      provider: 'webauthn',
      publicKeySpki: bytesToBase64Url(new Uint8Array(spkiBuffer)),
      publicKeyAlg,
    };
  } catch {
    return null;
  }
}

export async function clearLocalBiometricCredential(): Promise<void> {
  if (isNativeAndroidPlatform()) {
    try {
      await ApnaBiometric.clearCredential();
    } catch {
      // Best-effort native keystore cleanup
    }
  }
}

export async function verifyWebAuthnAssertionProof(params: {
  expectedCredentialId: string;
  assertionId: string;
  expectedChallenge: Uint8Array;
  expectedOrigin: string;
  expectedRpId: string;
  publicKeySpkiBase64Url: string;
  publicKeyAlg?: number;
  clientDataJSON: ArrayBuffer;
  authenticatorData: ArrayBuffer;
  signature: ArrayBuffer;
}): Promise<boolean> {
  try {
    if (!params.expectedCredentialId || !params.publicKeySpkiBase64Url) return false;
    if (!timingSafeEqualString(params.assertionId, params.expectedCredentialId)) return false;

    const clientDataBytes = new Uint8Array(params.clientDataJSON);
    const clientData = JSON.parse(new TextDecoder().decode(clientDataBytes)) as {
      type?: string;
      challenge?: string;
      origin?: string;
    };
    if (
      clientData.type !== 'webauthn.get' ||
      clientData.challenge !== bytesToBase64Url(params.expectedChallenge) ||
      clientData.origin !== params.expectedOrigin
    ) {
      return false;
    }

    const authData = new Uint8Array(params.authenticatorData);
    if (authData.length < 37) return false;

    const subtle = requireSubtleCrypto();
    const expectedRpHash = new Uint8Array(
      await subtle.digest('SHA-256', new TextEncoder().encode(params.expectedRpId))
    );
    const actualRpHash = authData.slice(0, 32);
    if (!timingSafeEqualBytes(actualRpHash, expectedRpHash)) return false;

    const flags = authData[32];
    const userPresent = (flags & 0x01) === 0x01;
    const userVerified = (flags & 0x04) === 0x04;
    if (!userPresent || !userVerified) return false;

    const clientDataHash = new Uint8Array(await subtle.digest('SHA-256', clientDataBytes));
    const signedData = concatBytes(authData, clientDataHash);
    const spkiBytes = base64UrlToBytes(params.publicKeySpkiBase64Url);
    const rawSig = new Uint8Array(params.signature);

    const toArrayBuffer = (bytes: Uint8Array): ArrayBuffer => {
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      return copy.buffer;
    };

    const spkiBuf = toArrayBuffer(spkiBytes);
    const signedBuf = toArrayBuffer(signedData);

    const alg = params.publicKeyAlg ?? -7;
    if (alg === -257) {
      const pubKey = await subtle.importKey(
        'spki',
        spkiBuf,
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify']
      );
      return await subtle.verify('RSASSA-PKCS1-v1_5', pubKey, toArrayBuffer(rawSig), signedBuf);
    }

    const p1363Sig = rawSig.length === 64 ? rawSig : ecdsaDerToP1363(rawSig);
    if (!p1363Sig) return false;
    const pubKey = await subtle.importKey(
      'spki',
      spkiBuf,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    return await subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      toArrayBuffer(p1363Sig),
      signedBuf
    );
  } catch {
    return false;
  }
}

export async function verifyLocalBiometricDetailed(
  securityOrCred?:
    | string
    | Pick<
        SecuritySettings,
        | 'biometricCredentialId'
        | 'biometricPublicKeySpki'
        | 'biometricPublicKeyAlg'
        | 'biometricProvider'
      >
): Promise<BiometricVerificationResult> {
  if (isNativeAndroidPlatform()) {
    try {
      const res = await ApnaBiometric.authenticate({
        title: 'Unlock Apna Hisab Plus',
        subtitle: 'Verify your fingerprint or biometric to unlock',
        negativeButtonText: 'Use PIN',
      });
      if (res?.verified === true) {
        return { verified: true };
      }
      return {
        verified: false,
        invalidated: Boolean(res?.invalidated),
        needsReenroll: Boolean(res?.needsReenroll),
        reason:
          res?.reason ||
          'Biometric verification unavailable or cancelled. Please enter your 4-digit PIN.',
      };
    } catch {
      return {
        verified: false,
        reason: 'Biometric verification failed. Please enter your 4-digit PIN.',
      };
    }
  }

  const security =
    typeof securityOrCred === 'string'
      ? { biometricCredentialId: securityOrCred }
      : securityOrCred;

  if (!security?.biometricCredentialId || !security?.biometricPublicKeySpki) {
    return {
      verified: false,
      needsReenroll: true,
      reason:
        'Hardware biometric verification is not bound on this browser. Please enter your 4-digit PIN.',
    };
  }

  try {
    if (
      typeof window === 'undefined' ||
      !window.PublicKeyCredential ||
      !navigator.credentials?.get
    ) {
      return {
        verified: false,
        reason: 'Biometric authentication is unavailable. Please enter your 4-digit PIN.',
      };
    }

    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const credIdBytes = base64UrlToBytes(security.biometricCredentialId);

    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [
          {
            id: credIdBytes.buffer.slice(
              credIdBytes.byteOffset,
              credIdBytes.byteOffset + credIdBytes.byteLength
            ) as ArrayBuffer,
            type: 'public-key',
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return {
        verified: false,
        reason: 'Biometric prompt was cancelled. Please enter your 4-digit PIN.',
      };
    }

    const response = assertion.response as AuthenticatorAssertionResponse;
    const verified = await verifyWebAuthnAssertionProof({
      expectedCredentialId: security.biometricCredentialId,
      assertionId: assertion.id,
      expectedChallenge: challenge,
      expectedOrigin: window.location.origin,
      expectedRpId: window.location.hostname,
      publicKeySpkiBase64Url: security.biometricPublicKeySpki,
      publicKeyAlg: security.biometricPublicKeyAlg,
      clientDataJSON: response.clientDataJSON,
      authenticatorData: response.authenticatorData,
      signature: response.signature,
    });

    return verified
      ? { verified: true }
      : {
          verified: false,
          reason:
            'Biometric cryptographic signature could not be verified. Please enter your 4-digit PIN.',
        };
  } catch {
    return {
      verified: false,
      reason: 'Biometric verification unavailable or cancelled. Please enter your 4-digit PIN.',
    };
  }
}

export async function verifyLocalBiometric(
  securityOrCred?:
    | string
    | Pick<
        SecuritySettings,
        | 'biometricCredentialId'
        | 'biometricPublicKeySpki'
        | 'biometricPublicKeyAlg'
        | 'biometricProvider'
      >
): Promise<boolean> {
  const res = await verifyLocalBiometricDetailed(securityOrCred);
  return res.verified;
}
