export function isPublicDemoMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('demo') === '1';
  } catch {
    return false;
  }
}

export function resolvePublicOrigin(origin: string): string {
  // If opened from AI Studio's login-gated dev preview URL, map to the public shared preview URL
  if (origin.includes('://ais-dev-')) {
    return origin.replace('://ais-dev-', '://ais-pre-');
  }
  return origin;
}

export function getPublicShareUrl(): string {
  if (typeof window === 'undefined') return '';
  const publicOrigin = resolvePublicOrigin(window.location.origin);
  const path = window.location.pathname || '/';
  return `${publicOrigin}${path}?demo=1`;
}

export async function copyPublicShareUrl(): Promise<{ ok: boolean; url: string }> {
  const url = getPublicShareUrl();
  if (!url) return { ok: false, url: '' };

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return { ok: true, url };
    }
  } catch {
    // Fallback to execCommand below
  }

  try {
    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (copied) {
        return { ok: true, url };
      }
    }
  } catch {
    // Return url so UI can still display it for manual copy
  }

  return { ok: false, url };
}
