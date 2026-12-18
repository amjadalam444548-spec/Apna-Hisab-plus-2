import { Capacitor, registerPlugin } from '@capacitor/core';
import { base64UrlToBytes } from './crypto';
import type { AppUpdateRelease } from './ownerUpdateApi';

export const APP_PACKAGE_ID = 'com.apnahisabplus.app';
export const CURRENT_WEB_VERSION_CODE = 3;

interface ApnaAppUpdatePlugin {
  getInstalledPackageInfo(): Promise<{
    packageName: string;
    versionCode: number;
    versionName: string;
    signingCertSha256: string;
    distributionFlavor?: 'play' | 'direct';
    directApkUpdatesAllowed?: boolean;
  }>;
  verifyAndInstallSignedUpdate(options: {
    versionName: string;
    versionCode: number;
    packageName: string;
    downloadUrl: string;
    apkSha256: string;
    signingCertSha256: string;
    manifestSignature: string;
    publicKeySpkiBase64: string;
    canonicalPayload: string;
  }): Promise<{ verified: boolean; installerLaunched: boolean; reason?: string }>;
}

const ApnaAppUpdate = registerPlugin<ApnaAppUpdatePlugin>('ApnaAppUpdate');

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

export function validateReleaseDownloadUrl(rawUrl: string): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) {
    return { ok: false, error: 'Download URL is missing or too long.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { ok: false, error: 'Update download URL must strictly use HTTPS.' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, error: 'Update download URL must not contain embedded credentials.' };
    }
    if (isPrivateOrLocalHostname(parsed.hostname)) {
      return { ok: false, error: 'Update download URL cannot target private or local network hosts.' };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, error: 'Invalid HTTPS update download URL.' };
  }
}

export function buildCanonicalReleaseManifestString(release: Pick<
  AppUpdateRelease,
  | 'versionName'
  | 'versionCode'
  | 'channel'
  | 'mandatory'
  | 'packageName'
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

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function getConfiguredManifestPublicKey(): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return env?.VITE_UPDATE_MANIFEST_PUBLIC_KEY?.trim() || '';
  } catch {
    return '';
  }
}

export async function verifyReleaseManifestSignature(params: {
  release: AppUpdateRelease;
  publicKeySpkiBase64?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { release } = params;
  const pubKeyB64 = (params.publicKeySpkiBase64 ?? getConfiguredManifestPublicKey()).trim();

  if (!pubKeyB64) {
    // Require signature if release claims to carry one, or fail closed if verification key is configured
    if (!release.manifestSignature) {
      return { ok: false, error: 'No manifest public verification key or signature is configured.' };
    }
    return { ok: false, error: 'Public verification key is not configured for update verification.' };
  }

  if (!release.manifestSignature || typeof release.manifestSignature !== 'string') {
    return { ok: false, error: 'Update manifest digital signature is missing.' };
  }

  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return { ok: false, error: 'WebCrypto is unavailable to verify update signature.' };
  }

  try {
    const spkiBytes = base64UrlToBytes(pubKeyB64);
    const sigBytes = base64UrlToBytes(release.manifestSignature);
    if (sigBytes.length !== 64) {
      return { ok: false, error: 'Malformed ECDSA P-256 signature length.' };
    }
    const pubKey = await crypto.subtle.importKey(
      'spki',
      toArrayBuffer(spkiBytes),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    const payloadBytes = new TextEncoder().encode(buildCanonicalReleaseManifestString(release));
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      toArrayBuffer(sigBytes),
      toArrayBuffer(payloadBytes)
    );
    return valid ? { ok: true } : { ok: false, error: 'Update manifest digital signature verification failed.' };
  } catch {
    return { ok: false, error: 'Unable to parse update manifest public key or signature.' };
  }
}

export async function validateUpdateReleaseForInstall(params: {
  release: AppUpdateRelease;
  installedVersionCode?: number;
  expectedSigningCertSha256?: string;
  publicKeySpkiBase64?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const {
    release,
    installedVersionCode = CURRENT_WEB_VERSION_CODE,
    expectedSigningCertSha256,
    publicKeySpkiBase64,
  } = params;

  if ((release.packageName || APP_PACKAGE_ID) !== APP_PACKAGE_ID) {
    return { ok: false, error: 'Update package ID mismatch. Refusing untrusted package.' };
  }

  if (!Number.isInteger(release.versionCode) || release.versionCode <= installedVersionCode) {
    return {
      ok: false,
      error: `Version downgrade or replay blocked (release ${release.versionCode} <= installed ${installedVersionCode}).`,
    };
  }

  const urlCheck = validateReleaseDownloadUrl(release.downloadUrl);
  if (!urlCheck.ok) {
    return urlCheck;
  }

  if (!release.apkSha256 || !/^[0-9a-f]{64}$/i.test(release.apkSha256)) {
    return { ok: false, error: 'Missing or invalid APK SHA-256 integrity digest.' };
  }

  if (!release.signingCertSha256 || !/^[0-9a-f]{64}$/i.test(release.signingCertSha256)) {
    return { ok: false, error: 'Missing or invalid Android signing certificate SHA-256 fingerprint.' };
  }

  if (
    expectedSigningCertSha256 &&
    release.signingCertSha256.toLowerCase() !== expectedSigningCertSha256.toLowerCase()
  ) {
    return { ok: false, error: 'APK signing certificate does not match the installed app certificate.' };
  }

  const sigCheck = await verifyReleaseManifestSignature({
    release,
    publicKeySpkiBase64,
  });
  if (!sigCheck.ok) {
    return sigCheck;
  }

  return { ok: true };
}

export async function triggerNativeVerifiedApkUpdate(
  release: AppUpdateRelease,
  publicKeySpkiBase64?: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
      return { ok: false, error: 'In-app APK installation is supported only on native Android.' };
    }
    const pkgInfo = await ApnaAppUpdate.getInstalledPackageInfo();
    if (pkgInfo.directApkUpdatesAllowed === false || pkgInfo.distributionFlavor === 'play') {
      return {
        ok: false,
        error: 'Direct APK installation is disabled in Google Play builds. Please update through Google Play Store.',
      };
    }
    const validation = await validateUpdateReleaseForInstall({
      release,
      installedVersionCode: pkgInfo.versionCode,
      expectedSigningCertSha256: pkgInfo.signingCertSha256,
      publicKeySpkiBase64,
    });
    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }
    const res = await ApnaAppUpdate.verifyAndInstallSignedUpdate({
      versionName: release.versionName,
      versionCode: release.versionCode,
      packageName: release.packageName || APP_PACKAGE_ID,
      downloadUrl: release.downloadUrl,
      apkSha256: release.apkSha256 || '',
      signingCertSha256: release.signingCertSha256 || '',
      manifestSignature: release.manifestSignature || '',
      publicKeySpkiBase64: (publicKeySpkiBase64 ?? getConfiguredManifestPublicKey()).trim(),
      canonicalPayload: buildCanonicalReleaseManifestString(release),
    });
    if (!res?.verified || !res?.installerLaunched) {
      return { ok: false, error: res?.reason || 'APK signature/integrity verification failed.' };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Verified update installation failed.',
    };
  }
}
