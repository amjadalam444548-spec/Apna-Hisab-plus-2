export type UpdateChannel = 'production' | 'beta' | 'internal';
export type UpdateStatus = 'draft' | 'published';

export interface AppUpdateRelease {
  id: string;
  packageName?: string;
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

export interface OwnerAuthSession {
  authorized: true;
  verifiedEmail: string;
  ownerToken: string;
  expiresAt: number;
}

const AUTHORIZED_OWNER_EMAIL = 'amjidattari565@gmail.com';

function getApiBaseUrl(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  const raw = env?.VITE_API_BASE_URL?.trim() || '';
  return raw.replace(/\/+$/, '');
}

/**
 * Verifies Google OAuth access token directly with the backend Express server.
 * Fail-closed: returns null unless backend confirms email_verified === true and
 * email exactly matches the authorized owner Gmail account, and issues a signed token.
 */
export async function verifyGoogleOwnerWithBackend(
  accessToken: string
): Promise<OwnerAuthSession | null> {
  if (!accessToken.trim()) return null;

  try {
    const res = await fetch(`${getApiBaseUrl()}/api/auth/verify-google`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ accessToken }),
    });

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as {
      authorized?: boolean;
      verifiedEmail?: string;
      emailVerified?: boolean;
      ownerToken?: string;
      expiresAt?: number;
    };

    if (
      data.authorized === true &&
      data.emailVerified === true &&
      typeof data.verifiedEmail === 'string' &&
      data.verifiedEmail.trim().toLowerCase() === AUTHORIZED_OWNER_EMAIL &&
      typeof data.ownerToken === 'string' &&
      data.ownerToken.length > 0 &&
      typeof data.expiresAt === 'number' &&
      data.expiresAt > Date.now()
    ) {
      return {
        authorized: true,
        verifiedEmail: AUTHORIZED_OWNER_EMAIL,
        ownerToken: data.ownerToken,
        expiresAt: data.expiresAt,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export async function revokeOwnerSessionWithBackend(token: string): Promise<void> {
  if (!token.trim()) return;
  try {
    await fetch(`${getApiBaseUrl()}/api/owner/logout`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Best-effort revocation
  }
}

export async function verifyOwnerSessionToken(token: string): Promise<boolean> {
  if (!token.trim()) return false;
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/owner/session`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { authorized?: boolean; email?: string };
    return (
      data.authorized === true &&
      typeof data.email === 'string' &&
      data.email.trim().toLowerCase() === AUTHORIZED_OWNER_EMAIL
    );
  } catch {
    return false;
  }
}

export async function fetchOwnerUpdates(
  ownerToken: string
): Promise<{ ok: true; updates: AppUpdateRelease[] } | { ok: false; unauthorized?: boolean; error: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/owner/updates`, {
      headers: {
        Authorization: `Bearer ${ownerToken}`,
      },
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, unauthorized: true, error: 'Owner authorization expired or denied.' };
    }
    const data = (await res.json()) as { ok?: boolean; updates?: AppUpdateRelease[]; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'Could not load app update releases.' };
    }
    return { ok: true, updates: Array.isArray(data.updates) ? data.updates : [] };
  } catch {
    return { ok: false, error: 'Unable to connect to App Update Management server.' };
  }
}

export async function createOwnerUpdate(
  ownerToken: string,
  payload: {
    versionName: string;
    versionCode: number;
    channel: UpdateChannel;
    rolloutPercent: number;
    mandatory: boolean;
    releaseNotes: string;
    downloadUrl: string;
    apkSha256?: string;
    signingCertSha256?: string;
    status: UpdateStatus;
  }
): Promise<{ ok: true; release: AppUpdateRelease } | { ok: false; unauthorized?: boolean; error: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/owner/updates`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify(payload),
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, unauthorized: true, error: 'Owner authorization expired or denied.' };
    }
    const data = (await res.json()) as { ok?: boolean; release?: AppUpdateRelease; error?: string };
    if (!res.ok || !data.ok || !data.release) {
      return { ok: false, error: data.error || 'Could not create app update release.' };
    }
    return { ok: true, release: data.release };
  } catch {
    return { ok: false, error: 'Unable to save app update release.' };
  }
}

export async function patchOwnerUpdate(
  ownerToken: string,
  id: string,
  payload: Partial<{
    status: UpdateStatus;
    rolloutPercent: number;
    mandatory: boolean;
    releaseNotes: string;
    downloadUrl: string;
    apkSha256: string;
    signingCertSha256: string;
  }>
): Promise<{ ok: true; release: AppUpdateRelease } | { ok: false; unauthorized?: boolean; error: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/owner/updates/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify(payload),
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, unauthorized: true, error: 'Owner authorization expired or denied.' };
    }
    const data = (await res.json()) as { ok?: boolean; release?: AppUpdateRelease; error?: string };
    if (!res.ok || !data.ok || !data.release) {
      return { ok: false, error: data.error || 'Could not update release.' };
    }
    return { ok: true, release: data.release };
  } catch {
    return { ok: false, error: 'Unable to update release.' };
  }
}

export async function deleteOwnerUpdate(
  ownerToken: string,
  id: string
): Promise<{ ok: true } | { ok: false; unauthorized?: boolean; error: string }> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/owner/updates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${ownerToken}`,
      },
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, unauthorized: true, error: 'Owner authorization expired or denied.' };
    }
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'Could not delete release.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Unable to delete release.' };
  }
}
