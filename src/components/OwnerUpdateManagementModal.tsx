import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Rocket,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  AppUpdateRelease,
  createOwnerUpdate,
  deleteOwnerUpdate,
  fetchOwnerUpdates,
  OwnerAuthSession,
  patchOwnerUpdate,
  UpdateChannel,
  UpdateStatus,
} from '../utils/ownerUpdateApi';

interface OwnerUpdateManagementModalProps {
  open: boolean;
  ownerSession: OwnerAuthSession;
  onClose: () => void;
  onSessionExpired: () => void;
}

export const OwnerUpdateManagementModal: React.FC<OwnerUpdateManagementModalProps> = ({
  open,
  ownerSession,
  onClose,
  onSessionExpired,
}) => {
  const [releases, setReleases] = useState<AppUpdateRelease[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [versionName, setVersionName] = useState('1.1.0');
  const [versionCode, setVersionCode] = useState('2');
  const [channel, setChannel] = useState<UpdateChannel>('production');
  const [rolloutPercent, setRolloutPercent] = useState('100');
  const [mandatory, setMandatory] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState('');
  const [apkSha256, setApkSha256] = useState('');
  const [signingCertSha256, setSigningCertSha256] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [publishNow, setPublishNow] = useState<UpdateStatus>('draft');

  const loadReleases = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchOwnerUpdates(ownerSession.ownerToken);
    setLoading(false);
    if (!res.ok) {
      if (res.unauthorized) {
        onSessionExpired();
        onClose();
        return;
      }
      setError(res.error);
      return;
    }
    setReleases(res.updates);
  }, [ownerSession.ownerToken, onSessionExpired, onClose]);

  useEffect(() => {
    if (open) {
      void loadReleases();
    }
  }, [open, loadReleases]);

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setError(null);
    setFeedback(null);

    const parsedCode = Number.parseInt(versionCode, 10);
    const parsedRollout = Number.parseInt(rolloutPercent, 10);
    setCreating(true);
    const res = await createOwnerUpdate(ownerSession.ownerToken, {
      versionName: versionName.trim(),
      versionCode: parsedCode,
      channel,
      rolloutPercent: parsedRollout,
      mandatory,
      releaseNotes: releaseNotes.trim(),
      downloadUrl: downloadUrl.trim(),
      apkSha256: apkSha256.trim() || undefined,
      signingCertSha256: signingCertSha256.trim() || undefined,
      status: publishNow,
    });
    setCreating(false);

    if (!res.ok) {
      if (res.unauthorized) {
        onSessionExpired();
        onClose();
        return;
      }
      setError(res.error);
      return;
    }

    setReleases((prev) => [res.release, ...prev]);
    setReleaseNotes('');
    setDownloadUrl('');
    setApkSha256('');
    setSigningCertSha256('');
    setVersionCode(String((Number.isInteger(parsedCode) ? parsedCode : 1) + 1));
    setFeedback(
      res.release.status === 'published'
        ? `Published v${res.release.versionName} (${res.release.versionCode})`
        : `Saved draft v${res.release.versionName} (${res.release.versionCode})`
    );
  };

  const handleToggleStatus = async (item: AppUpdateRelease) => {
    setBusyId(item.id);
    setError(null);
    setFeedback(null);
    const nextStatus: UpdateStatus = item.status === 'published' ? 'draft' : 'published';
    const res = await patchOwnerUpdate(ownerSession.ownerToken, item.id, {
      status: nextStatus,
    });
    setBusyId(null);

    if (!res.ok) {
      if (res.unauthorized) {
        onSessionExpired();
        onClose();
        return;
      }
      setError(res.error);
      return;
    }

    setReleases((prev) => prev.map((r) => (r.id === item.id ? res.release : r)));
    setFeedback(
      nextStatus === 'published'
        ? `Published v${res.release.versionName}`
        : `Moved v${res.release.versionName} back to draft`
    );
  };

  const handleDelete = async (item: AppUpdateRelease) => {
    setBusyId(item.id);
    setError(null);
    setFeedback(null);
    const res = await deleteOwnerUpdate(ownerSession.ownerToken, item.id);
    setBusyId(null);

    if (!res.ok) {
      if (res.unauthorized) {
        onSessionExpired();
        onClose();
        return;
      }
      setError(res.error);
      return;
    }

    setReleases((prev) => prev.filter((r) => r.id !== item.id));
    setFeedback(`Removed release v${item.versionName}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="App Update Management"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-[24px] border border-emerald-900/15 bg-[#FFF8F0] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#0B7A43] to-[#086236] px-5 py-4 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <Rocket className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-base font-extrabold">App Update Management</h3>
              <p className="flex items-center gap-1.5 truncate text-[11px] font-semibold text-emerald-100">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Verified Owner · {ownerSession.verifiedEmail}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {feedback && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0B7A43]" />
              <span>{feedback}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700"
            >
              {error}
            </div>
          )}

          {/* Create / Publish Release Form */}
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="space-y-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-zinc-950">Create App Update Release</h4>
              <span className="text-[11px] font-bold text-[#0B7A43]">com.apnahisabplus.app</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-zinc-700">
                  Version Name
                </label>
                <input
                  type="text"
                  required
                  value={versionName}
                  onChange={(e) => setVersionName(e.target.value)}
                  placeholder="1.1.0"
                  className="min-h-[42px] w-full rounded-xl border border-zinc-200 px-3 text-sm font-semibold focus:border-[#0B7A43] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-zinc-700">
                  Version Code
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={versionCode}
                  onChange={(e) => setVersionCode(e.target.value)}
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-zinc-200 px-3 text-sm font-semibold focus:border-[#0B7A43] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-zinc-700">
                  Release Channel
                </label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as UpdateChannel)}
                  className="min-h-[42px] w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold focus:border-[#0B7A43] focus:outline-none"
                >
                  <option value="production">Production</option>
                  <option value="beta">Beta</option>
                  <option value="internal">Internal</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-zinc-700">
                  Rollout (%)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={100}
                  value={rolloutPercent}
                  onChange={(e) => setRolloutPercent(e.target.value)}
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-zinc-200 px-3 text-sm font-semibold focus:border-[#0B7A43] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-zinc-700">
                Download / Play Store HTTPS URL (optional)
              </label>
              <input
                type="url"
                dir="ltr"
                value={downloadUrl}
                onChange={(e) => setDownloadUrl(e.target.value)}
                placeholder="https://play.google.com/store/apps/details?id=com.apnahisabplus.app"
                className="min-h-[42px] w-full rounded-xl border border-zinc-200 px-3 text-xs focus:border-[#0B7A43] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-zinc-700">
                  APK SHA-256 Digest (required for direct APK, 64 hex)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={apkSha256}
                  onChange={(e) => setApkSha256(e.target.value)}
                  placeholder="64-char SHA-256 of release APK"
                  className="min-h-[40px] w-full rounded-xl border border-zinc-200 px-3 font-mono text-[11px] focus:border-[#0B7A43] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-zinc-700">
                  Signing Cert SHA-256 (required for direct APK, 64 hex)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={signingCertSha256}
                  onChange={(e) => setSigningCertSha256(e.target.value)}
                  placeholder="64-char SHA-256 of release cert"
                  className="min-h-[40px] w-full rounded-xl border border-zinc-200 px-3 font-mono text-[11px] focus:border-[#0B7A43] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-zinc-700">
                Release Notes
              </label>
              <textarea
                required
                rows={2}
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
                placeholder="Describe improvements, fixes, and security updates..."
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium focus:border-[#0B7A43] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-700">
                <input
                  type="checkbox"
                  checked={mandatory}
                  onChange={(e) => setMandatory(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#0B7A43]"
                />
                <span>Mandatory Update</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={creating}
                  onClick={() => setPublishNow('draft')}
                  className="min-h-[40px] rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-bold text-zinc-800 hover:bg-zinc-50 disabled:opacity-60"
                >
                  Save Draft
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  onClick={() => setPublishNow('published')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0B7A43] px-4 text-xs font-extrabold text-white shadow-xs hover:brightness-105 disabled:opacity-60"
                >
                  {creating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="h-3.5 w-3.5" />
                  )}
                  <span>Publish Update</span>
                </button>
              </div>
            </div>
          </form>

          {/* Existing Releases */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h4 className="text-xs font-extrabold tracking-wider text-zinc-500 uppercase">
                Managed Releases ({releases.length})
              </h4>
              <button
                type="button"
                onClick={() => void loadReleases()}
                className="text-xs font-bold text-[#0B7A43] hover:underline"
              >
                Refresh
              </button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center rounded-2xl border border-emerald-900/10 bg-white py-8 text-xs font-semibold text-zinc-500">
                <Loader2 className="me-2 h-4 w-4 animate-spin text-[#0B7A43]" />
                <span>Loading verified releases...</span>
              </div>
            ) : releases.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-5 text-center text-xs font-medium text-zinc-500">
                No update releases created yet. Create a draft or publish your first release above.
              </div>
            ) : (
              <div className="space-y-2.5">
                {releases.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-2xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-zinc-950">
                          v{item.versionName}{' '}
                          <span className="tabular-nums text-xs font-semibold text-zinc-500">
                            (Build {item.versionCode})
                          </span>
                        </p>
                        <p className="text-[11px] font-semibold text-zinc-500">
                          {item.channel} · {item.rolloutPercent}% rollout
                          {item.mandatory ? ' · Mandatory' : ''}
                          {item.manifestSignature ? ' · ECDSA Signed' : ''}
                          {item.apkSha256 ? ' · SHA-256 Verified' : ''}
                        </p>
                      </div>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                          item.status === 'published'
                            ? 'bg-emerald-50 text-[#0B7A43]'
                            : 'bg-orange-50 text-[#F97316]'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-zinc-700">{item.releaseNotes}</p>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleToggleStatus(item)}
                        className={`min-h-[36px] rounded-xl px-3 text-xs font-bold ${
                          item.status === 'published'
                            ? 'border border-orange-200 bg-[#FFF8F0] text-[#F97316]'
                            : 'bg-[#0B7A43] text-white'
                        }`}
                      >
                        {item.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDelete(item)}
                        aria-label="Delete release"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
