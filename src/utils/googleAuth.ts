export interface GoogleSignInSuccess {
  ok: true;
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  photoDataUrl?: string;
  accessToken: string;
  expiresAt: number;
}

export interface GoogleSignInFailure {
  ok: false;
  notConfigured?: boolean;
  error: string;
}

export type GoogleSignInResult = GoogleSignInSuccess | GoogleSignInFailure;

interface GoogleOAuth2TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
  error_description?: string;
}

interface GoogleOAuth2ErrorResponse {
  type?: string;
  message?: string;
}

interface GoogleIdentityNamespace {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        hint?: string;
        callback: (response: GoogleOAuth2TokenResponse) => void;
        error_callback?: (err: GoogleOAuth2ErrorResponse) => void;
      }) => {
        requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
      };
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentityNamespace;
  }
}

const GIS_SCRIPT_ID = 'apna-google-identity-script';
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

export function getConfiguredGoogleClientId(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  return (env?.VITE_GOOGLE_CLIENT_ID ?? '').trim();
}

export function isGoogleSignInConfigured(): boolean {
  return getConfiguredGoogleClientId().length > 0;
}

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Sign-In requires an active browser or WebView context.'));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(GIS_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if (window.google?.accounts?.oauth2) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Could not reach Google Identity Services. Check internet connection.')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.id = GIS_SCRIPT_ID;
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.oauth2) {
        resolve();
      } else {
        reject(new Error('Google Identity Services loaded without OAuth2 support.'));
      }
    };
    script.onerror = () => {
      reject(new Error('Could not reach Google Identity Services. Check internet connection.'));
    };
    document.head.appendChild(script);
  });
}

/**
 * Initiates official Google OAuth 2.0 Sign-In via Google Identity Services (no passwords handled by app).
 * Requires VITE_GOOGLE_CLIENT_ID to be configured in build environment.
 */
export async function signInWithGoogleOfficial(
  loginHint?: string
): Promise<GoogleSignInResult> {
  const clientId = getConfiguredGoogleClientId();
  if (!clientId) {
    return {
      ok: false,
      notConfigured: true,
      error:
        'Google Sign-In is not provisioned yet. Configure VITE_GOOGLE_CLIENT_ID (and google-services.json with release/debug SHA-1 for Android APK) to enable official Google Sign-In.',
    };
  }

  try {
    await loadGoogleIdentityScript();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to initialize Google Sign-In.',
    };
  }

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    return {
      ok: false,
      error: 'Google Identity Services unavailable in this runtime.',
    };
  }

  const trimmedHint = loginHint?.trim();

  return new Promise<GoogleSignInResult>((resolve) => {
    let settled = false;
    const finish = (result: GoogleSignInResult) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    try {
      const tokenClient = oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid email profile',
        ...(trimmedHint ? { hint: trimmedHint } : {}),
        callback: async (tokenResponse) => {
          if (tokenResponse.error || !tokenResponse.access_token) {
            finish({
              ok: false,
              error:
                tokenResponse.error_description ||
                tokenResponse.error ||
                'Google authentication did not return a valid session token.',
            });
            return;
          }

          try {
            const [res, tokenInfoRes] = await Promise.all([
              fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: {
                  Authorization: `Bearer ${tokenResponse.access_token}`,
                },
              }),
              fetch(
                `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(
                  tokenResponse.access_token
                )}`
              ).catch(() => null),
            ]);
            if (!res.ok) {
              finish({
                ok: false,
                error: 'Google profile verification failed. Please try signing in again.',
              });
              return;
            }
            const userInfo = (await res.json()) as {
              sub?: string;
              email?: string;
              email_verified?: boolean;
              name?: string;
              picture?: string;
            };

            if (tokenInfoRes && tokenInfoRes.ok) {
              const tokenInfo = (await tokenInfoRes.json()) as {
                aud?: string;
                azp?: string;
                sub?: string;
                email?: string;
              };
              const audOrAzp = tokenInfo.aud || tokenInfo.azp;
              if (
                audOrAzp &&
                tokenInfo.aud !== clientId &&
                tokenInfo.azp !== clientId
              ) {
                finish({
                  ok: false,
                  error: 'Google authentication token audience did not match this application.',
                });
                return;
              }
              if (tokenInfo.sub && userInfo.sub && tokenInfo.sub !== userInfo.sub) {
                finish({
                  ok: false,
                  error: 'Google authentication identity claims were inconsistent.',
                });
                return;
              }
            }

            if (!userInfo.sub || !userInfo.email || userInfo.email_verified !== true) {
              finish({
                ok: false,
                error: 'Google account did not return a verified email address.',
              });
              return;
            }

            const expiresInSec =
              typeof tokenResponse.expires_in === 'number'
                ? tokenResponse.expires_in
                : Number(tokenResponse.expires_in || 3600);
            const safeTtlMs =
              Number.isFinite(expiresInSec) && expiresInSec > 0
                ? expiresInSec * 1000
                : 3600 * 1000;

            finish({
              ok: true,
              uid: userInfo.sub,
              email: userInfo.email,
              emailVerified: true,
              displayName: userInfo.name?.trim() || userInfo.email.split('@')[0],
              ...(userInfo.picture ? { photoDataUrl: userInfo.picture } : {}),
              accessToken: tokenResponse.access_token,
              // Retain UI profile session for 30 days on-device unless user signs out
              expiresAt: Date.now() + Math.max(safeTtlMs, 30 * 24 * 60 * 60 * 1000),
            });
          } catch {
            finish({
              ok: false,
              error: 'Failed to verify Google account details over network.',
            });
          }
        },
        error_callback: (err) => {
          finish({
            ok: false,
            error:
              err.type === 'popup_closed'
                ? 'Google sign-in window was closed before completing authentication.'
                : err.type === 'popup_failed_to_open'
                  ? 'Google sign-in popup was blocked. Please allow popups and try again.'
                  : err.message || 'Google sign-in could not be completed.',
          });
        },
      });

      tokenClient.requestAccessToken({ prompt: 'select_account' });
    } catch {
      finish({
        ok: false,
        error: 'Unable to open Google sign-in prompt.',
      });
    }
  });
}
