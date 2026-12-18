import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  KeyRound,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AppStrings } from '../i18n/appStrings';
import { getProfileSettingsStrings } from '../i18n/profileSettingsStrings';
import {
  BackupPreviewSummary,
  exportBackupJsonWithIntegrity,
  exportEncryptedBackupJson,
  getPrivacyAgreedAt,
  importBackupInput,
  inspectBackupInput,
  isEncryptedBackupJson,
} from '../store/storage';
import {
  AppSettings,
  BusinessEntry,
  GoalWithProgress,
  HomeHisabEntry,
  LoanRepayment,
  SavingsEntry,
  SavingsMap,
} from '../types/apna';
import {
  buildBusinessStatement,
  buildHomeHisabStatement,
  buildSavingsMapsStatement,
  buildSavingsStatement,
  rowsToSafeCsv,
  StatementPreviewData,
  triggerFileDownload,
} from '../utils/profileFilesHelper';
import { getVaultKeyPersistenceMode } from '../utils/storageCrypto';

type FileCategoryFilter = 'all' | 'backups' | 'statements' | 'legal';

interface ProfileFilesScreenProps {
  appSettings: AppSettings;
  goals: GoalWithProgress[];
  entries: SavingsEntry[];
  savingsMaps: SavingsMap[];
  businessEntries: BusinessEntry[];
  loanRepayments: LoanRepayment[];
  homeHisabEntries: HomeHisabEntry[];
  initialCategory?: FileCategoryFilter;
  isDemoMode?: boolean;
  strings: AppStrings;
  onSyncNow?: () => Promise<void> | void;
  onDataRestored?: () => void;
  onOpenPrivacy: () => void;
  onOpenApprovals: () => void;
  onOpenSettingsData: () => void;
  onBack: () => void;
}

function formatReadableDate(iso: string | null): string {
  if (!iso) return 'Not recorded';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Recorded';
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export const ProfileFilesScreen: React.FC<ProfileFilesScreenProps> = ({
  appSettings,
  goals,
  entries,
  savingsMaps,
  businessEntries,
  loanRepayments,
  homeHisabEntries,
  initialCategory = 'all',
  isDemoMode = false,
  strings,
  onSyncNow,
  onDataRestored,
  onOpenPrivacy,
  onOpenApprovals,
  onOpenSettingsData,
  onBack,
}) => {
  const ps = getProfileSettingsStrings(appSettings.language);
  const currencyCode = appSettings.currencyCode || 'PKR';

  const [categoryFilter, setCategoryFilter] = useState<FileCategoryFilter>(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [encryptPassphrase, setEncryptPassphrase] = useState('');
  const [showEncryptDrawer, setShowEncryptDrawer] = useState(false);
  const [pendingEncryptedRaw, setPendingEncryptedRaw] = useState<string | null>(null);
  const [decryptPassphrase, setDecryptPassphrase] = useState('');
  const [pendingBackup, setPendingBackup] = useState<{
    rawText: string;
    passphrase?: string;
    summary: BackupPreviewSummary;
  } | null>(null);
  const [activePreview, setActivePreview] = useState<StatementPreviewData | null>(null);

  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const agreedAt = isDemoMode ? null : getPrivacyAgreedAt();
  const mirroredAt =
    typeof localStorage !== 'undefined' ? localStorage.getItem('apna_hisab_last_mirrored_at') : null;
  const vaultMode = getVaultKeyPersistenceMode();
  const vaultLabel =
    vaultMode === 'native'
      ? 'AndroidKeyStore Hardware AES-256-GCM'
      : vaultMode === 'indexeddb'
        ? 'IndexedDB Non-Extractable AES-256-GCM'
        : vaultMode === 'ephemeral'
          ? 'Session Key Only (Restricted Browser Mode)'
          : 'Not Initialized';

  const notify = (msg: string) => {
    setError(null);
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3000);
  };

  const statements = useMemo<StatementPreviewData[]>(() => {
    return [
      buildSavingsStatement(goals, entries, currencyCode),
      buildBusinessStatement(businessEntries, loanRepayments, currencyCode),
      buildHomeHisabStatement(homeHisabEntries, currencyCode),
      buildSavingsMapsStatement(savingsMaps, currencyCode),
    ];
  }, [goals, entries, businessEntries, loanRepayments, homeHisabEntries, savingsMaps, currencyCode]);

  const query = searchQuery.trim().toLowerCase();
  const matchesSearch = (...fields: string[]) =>
    !query || fields.some((f) => f.toLowerCase().includes(query));

  const handleExportStandardBackup = async () => {
    setError(null);
    try {
      const json = await exportBackupJsonWithIntegrity();
      triggerFileDownload(
        `apna-hisab-plus-backup-${new Date().toISOString().slice(0, 10)}.json`,
        json,
        'application/json'
      );
      notify(ps.backupDownloadedMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export backup safely.');
    }
  };

  const handleExportEncryptedBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (encryptPassphrase.trim().length < 6) {
      setError('Backup passphrase must be at least 6 characters.');
      return;
    }
    try {
      const json = await exportEncryptedBackupJson(encryptPassphrase.trim());
      setEncryptPassphrase('');
      setShowEncryptDrawer(false);
      triggerFileDownload(
        `apna-hisab-plus-backup-encrypted-${new Date().toISOString().slice(0, 10)}.json`,
        json,
        'application/json'
      );
      notify(ps.backupDownloadedMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to encrypt and export backup.');
    }
  };

  const handleSelectRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Backup file exceeds the 5 MB safety limit.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const rawText = reader.result;
      if (isEncryptedBackupJson(rawText)) {
        setError(null);
        setDecryptPassphrase('');
        setPendingEncryptedRaw(rawText);
        return;
      }
      const preview = await inspectBackupInput(rawText);
      if (preview.ok) {
        setError(null);
        setPendingBackup({ rawText, summary: preview.summary });
      } else {
        setError(preview.error);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUnlockEncryptedBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEncryptedRaw) return;
    setError(null);
    const preview = await inspectBackupInput(pendingEncryptedRaw, decryptPassphrase);
    if (preview.ok) {
      setPendingBackup({
        rawText: pendingEncryptedRaw,
        passphrase: decryptPassphrase,
        summary: preview.summary,
      });
      setPendingEncryptedRaw(null);
      setDecryptPassphrase('');
    } else {
      setError(preview.error);
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup) return;
    const target = pendingBackup;
    setPendingBackup(null);
    const res = await importBackupInput(target.rawText, target.passphrase);
    if (res.ok) {
      onDataRestored?.();
      notify(ps.backupRestoredMsg(res.count));
    } else {
      setError(res.error);
    }
  };

  const handleExportStatementCsv = (stmt: StatementPreviewData) => {
    const csv = rowsToSafeCsv(stmt.headers, stmt.rows);
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(`apna-hisab-${stmt.id}-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8');
    notify(`${stmt.title} exported as CSV.`);
  };

  const handleExportStatementJson = (stmt: StatementPreviewData) => {
    const payload = {
      app: 'Apna Hisab Plus',
      statementId: stmt.id,
      title: stmt.title,
      generatedAt: new Date().toISOString(),
      currencyCode,
      summary: stmt.summaryMetrics,
      headers: stmt.headers,
      rows: stmt.rows,
    };
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      `apna-hisab-${stmt.id}-${dateStamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    notify(`${stmt.title} exported as JSON.`);
  };

  const showBackups = categoryFilter === 'all' || categoryFilter === 'backups';
  const showStatements = categoryFilter === 'all' || categoryFilter === 'statements';
  const showLegal = categoryFilter === 'all' || categoryFilter === 'legal';

  const backupMatchCount =
    (matchesSearch('Standard JSON Backup', 'SHA-256 integrity recovery') ? 1 : 0) +
    (matchesSearch('Encrypted Vault Backup', 'AES-256-GCM passphrase') ? 1 : 0) +
    (matchesSearch('Restore Backup JSON', 'import recover') ? 1 : 0) +
    (matchesSearch(ps.filesLocalMirrorTitle, 'IndexedDB offline snapshot', vaultLabel) ? 1 : 0);

  const visibleStatements = statements.filter((stmt) =>
    matchesSearch(stmt.title, stmt.subtitle, ...stmt.summaryMetrics.map((m) => m.label))
  );

  const legalMatchCount =
    (matchesSearch('Privacy Policy', 'Local storage data policy') ? 1 : 0) +
    (matchesSearch('Offline Transparency Approval', 'consent record') ? 1 : 0) +
    (matchesSearch(ps.filesDeletedPolicyTitle, 'delete account wipe data') ? 1 : 0);

  const totalVisible =
    (showBackups ? backupMatchCount : 0) +
    (showStatements ? visibleStatements.length : 0) +
    (showLegal ? legalMatchCount : 0);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-white text-zinc-800 shadow-xs hover:bg-orange-50"
            aria-label={strings.back}
          >
            <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
          </button>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-extrabold text-zinc-950">{ps.profileFilesTitle}</h2>
            <p className="truncate text-xs font-medium text-zinc-500">{ps.profileFilesSub}</p>
          </div>
        </div>
      </div>

      {/* Live Vault Summary Strip */}
      <section className="grid grid-cols-2 gap-3 rounded-[22px] border border-emerald-900/10 bg-white p-4 shadow-2xs sm:grid-cols-4 sm:p-5">
        <div>
          <p className="text-[11px] font-bold tracking-wide text-zinc-500 uppercase">Goals &amp; Entries</p>
          <p className="tabular-nums mt-1 text-lg font-extrabold text-zinc-950">
            {goals.length} · {entries.length}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-bold tracking-wide text-zinc-500 uppercase">Business &amp; Home</p>
          <p className="tabular-nums mt-1 text-lg font-extrabold text-zinc-950">
            {businessEntries.length} · {homeHisabEntries.length}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-bold tracking-wide text-zinc-500 uppercase">Last Mirror</p>
          <p className="tabular-nums mt-1 text-sm font-extrabold text-[#0B7A43]">
            {formatReadableDate(mirroredAt)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-bold tracking-wide text-zinc-500 uppercase">
            {ps.filesVaultStatusLabel}
          </p>
          <p className="mt-1 truncate text-xs font-extrabold text-zinc-800" title={vaultLabel}>
            {vaultMode === 'native' || vaultMode === 'indexeddb' ? 'AES-256-GCM Active' : 'Session Mode'}
          </p>
        </div>
      </section>

      {/* Search & Category Tabs */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={ps.filesSearchPlaceholder}
            aria-label={ps.filesSearchPlaceholder}
            className="min-h-[46px] w-full rounded-2xl border border-emerald-900/10 bg-white ps-10 pe-10 text-sm font-medium text-zinc-900 shadow-2xs placeholder:text-zinc-400 focus:border-[#0B7A43] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 end-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Profile file categories">
          {(
            [
              { id: 'all', label: ps.filesTabAll },
              { id: 'backups', label: ps.filesTabBackups },
              { id: 'statements', label: ps.filesTabStatements },
              { id: 'legal', label: ps.filesTabLegal },
            ] as Array<{ id: FileCategoryFilter; label: string }>
          ).map((tab) => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategoryFilter(tab.id)}
                className={`min-h-[44px] rounded-xl px-4 text-xs font-extrabold transition-colors ${
                  active
                    ? 'bg-[#0B7A43] text-white shadow-xs'
                    : 'border border-emerald-900/10 bg-white text-zinc-700 hover:bg-emerald-50/60'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0B7A43]" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700"
        >
          {error}
        </div>
      )}

      {totalVisible === 0 && (
        <div className="rounded-[22px] border border-dashed border-zinc-200 bg-white p-8 text-center">
          <p className="text-sm font-bold text-zinc-700">No matching files or records found.</p>
          <p className="mt-1 text-xs text-zinc-500">Try clearing your search or switching category tabs.</p>
        </div>
      )}

      {/* ---------------- CATEGORY 1: BACKUPS & LOCAL RECOVERY ---------------- */}
      {showBackups && backupMatchCount > 0 && (
        <section className="space-y-3">
          <h3 className="px-1 text-[11px] font-extrabold tracking-widest text-zinc-500 uppercase">
            {ps.filesCategoryBackups}
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {matchesSearch('Standard JSON Backup', 'SHA-256 integrity recovery') && (
              <article className="flex flex-col justify-between gap-4 rounded-[20px] border border-emerald-900/10 bg-white p-4 shadow-2xs sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#0B7A43]">
                    <FolderArchive className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-extrabold text-zinc-950">Standard JSON Backup</h4>
                    <p className="tabular-nums mt-0.5 text-xs font-semibold text-zinc-500">
                      JSON · SHA-256 Verified · {goals.length + entries.length + businessEntries.length} items
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                      Full ledger snapshot compatible with all previous Apna Hisab Plus versions. Excludes PINs &amp; passwords.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleExportStandardBackup()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B7A43] px-4 text-xs font-extrabold text-white hover:brightness-105"
                >
                  <Download className="h-4 w-4" />
                  <span>{ps.exportBackupBtn}</span>
                </button>
              </article>
            )}

            {matchesSearch('Encrypted Vault Backup', 'AES-256-GCM passphrase') && (
              <article className="flex flex-col justify-between gap-4 rounded-[20px] border border-emerald-900/10 bg-white p-4 shadow-2xs sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#F97316]">
                    <KeyRound className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-extrabold text-zinc-950">Encrypted Vault Backup</h4>
                    <p className="mt-0.5 text-xs font-semibold text-zinc-500">
                      AES-256-GCM · PBKDF2-SHA256
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                      Password-protected encrypted archive for sharing across devices or storing in cloud drives safely.
                    </p>
                  </div>
                </div>
                {showEncryptDrawer ? (
                  <form onSubmit={(e) => void handleExportEncryptedBackup(e)} className="space-y-2">
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={encryptPassphrase}
                      onChange={(e) => setEncryptPassphrase(e.target.value)}
                      placeholder="Passphrase (min 6 characters)"
                      className="min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-xs font-semibold focus:border-[#0B7A43] focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowEncryptDrawer(false);
                          setEncryptPassphrase('');
                        }}
                        className="min-h-[44px] flex-1 rounded-xl border border-zinc-200 text-xs font-bold text-zinc-700"
                      >
                        {strings.cancel}
                      </button>
                      <button
                        type="submit"
                        className="min-h-[44px] flex-1 rounded-xl bg-[#F97316] text-xs font-extrabold text-white"
                      >
                        Encrypt &amp; Save
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowEncryptDrawer(true)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-orange-200 bg-[#FFF8F0] px-4 text-xs font-extrabold text-[#F97316] hover:bg-orange-50"
                  >
                    <Download className="h-4 w-4" />
                    <span>Export Encrypted JSON</span>
                  </button>
                )}
              </article>
            )}

            {matchesSearch('Restore Backup JSON', 'import recover') && (
              <article className="flex flex-col justify-between gap-4 rounded-[20px] border border-emerald-900/10 bg-white p-4 shadow-2xs sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Upload className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-extrabold text-zinc-950">{ps.restoreBackupBtn}</h4>
                    <p className="mt-0.5 text-xs font-semibold text-zinc-500">
                      JSON · SHA-256 &amp; Rollback Protected
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                      Preview exact record counts and verify cryptographic integrity before restoring. Active PIN remains intact.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => restoreInputRef.current?.click()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-extrabold text-zinc-900 hover:bg-zinc-50"
                >
                  <Upload className="h-4 w-4" />
                  <span>Select Backup File (.json)</span>
                </button>
                <input
                  ref={restoreInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleSelectRestoreFile}
                  className="hidden"
                />
              </article>
            )}

            {matchesSearch(ps.filesLocalMirrorTitle, 'IndexedDB offline snapshot', vaultLabel) && (
              <article className="flex flex-col justify-between gap-4 rounded-[20px] border border-emerald-900/10 bg-white p-4 shadow-2xs sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                    <Database className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-extrabold text-zinc-950">{ps.filesLocalMirrorTitle}</h4>
                    <p className="tabular-nums mt-0.5 text-xs font-semibold text-zinc-500">
                      IndexedDB · {formatReadableDate(mirroredAt)}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                      {vaultLabel}. Epoch-protected local recovery mirror on this device.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={syncing || !onSyncNow}
                  onClick={async () => {
                    if (!onSyncNow) return;
                    setSyncing(true);
                    await onSyncNow();
                    setSyncing(false);
                    notify(strings.offlineSyncedStatus);
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-xs font-extrabold text-[#0B7A43] hover:bg-emerald-100 disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{ps.syncNowBtn}</span>
                </button>
              </article>
            )}
          </div>
        </section>
      )}

      {/* ---------------- CATEGORY 2: FINANCIAL STATEMENTS & REPORTS ---------------- */}
      {showStatements && visibleStatements.length > 0 && (
        <section className="space-y-3">
          <h3 className="px-1 text-[11px] font-extrabold tracking-widest text-zinc-500 uppercase">
            {ps.filesCategoryStatements}
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleStatements.map((stmt) => (
              <article
                key={stmt.id}
                className="flex flex-col justify-between gap-4 rounded-[20px] border border-emerald-900/10 bg-white p-4 shadow-2xs sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#0B7A43]">
                      <FileSpreadsheet className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-sm font-extrabold text-zinc-950">{stmt.title}</h4>
                      <p className="tabular-nums mt-0.5 text-xs font-semibold text-zinc-500">
                        {stmt.subtitle} · Live Ledger
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl border border-emerald-900/5 bg-[#FFF8F0]/70 p-2.5">
                    {stmt.summaryMetrics.map((metric) => (
                      <div key={metric.label} className="min-w-0">
                        <p className="truncate text-[10px] font-bold text-zinc-500 uppercase">
                          {metric.label}
                        </p>
                        <p dir="ltr" className="tabular-nums mt-0.5 truncate text-xs font-extrabold text-zinc-900">
                          {metric.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setActivePreview(stmt)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-bold text-zinc-800 hover:bg-zinc-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{ps.filesPreviewBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportStatementCsv(stmt)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-bold text-[#0B7A43] hover:bg-emerald-100"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportStatementJson(stmt)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-orange-200 bg-[#FFF8F0] px-2.5 text-xs font-bold text-[#F97316] hover:bg-orange-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>JSON</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ---------------- CATEGORY 3: LEGAL & PRIVACY RECORDS ---------------- */}
      {showLegal && legalMatchCount > 0 && (
        <section className="space-y-3">
          <h3 className="px-1 text-[11px] font-extrabold tracking-widest text-zinc-500 uppercase">
            {ps.filesCategoryLegal}
          </h3>
          <div className="divide-y divide-zinc-100 overflow-hidden rounded-[20px] border border-emerald-900/10 bg-white shadow-2xs">
            {matchesSearch('Privacy Policy', 'Local storage data policy') && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#0B7A43]">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-zinc-950">{strings.privacyPolicyTitle}</p>
                    <p className="tabular-nums text-xs font-medium text-zinc-500">
                      Offline Storage &amp; OAuth Disclosure · Agreed: {formatReadableDate(agreedAt)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="min-h-[44px] rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-xs font-extrabold text-[#0B7A43] hover:bg-emerald-100"
                >
                  Open Document
                </button>
              </div>
            )}

            {matchesSearch('Offline Transparency Approval', 'consent record') && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-zinc-950">Offline Transparency Approval</p>
                    <p className="tabular-nums text-xs font-medium text-zinc-500">
                      User Consent Record · Status: {agreedAt ? `Accepted (${formatReadableDate(agreedAt)})` : 'Pending'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenApprovals}
                  className="min-h-[44px] rounded-xl border border-zinc-200 bg-white px-4 text-xs font-extrabold text-zinc-800 hover:bg-zinc-50"
                >
                  View Approval
                </button>
              </div>
            )}

            {matchesSearch(ps.filesDeletedPolicyTitle, 'delete account wipe data') && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                    <Trash2 className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-zinc-950">{ps.filesDeletedPolicyTitle}</p>
                    <p className="text-xs font-medium text-zinc-500">
                      Self-Service Account Removal &amp; Full Local Data Wipe Controls
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenSettingsData}
                  className="min-h-[44px] rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-extrabold text-red-700 hover:bg-red-100"
                >
                  Manage Deletion
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Statement In-App Live Preview Modal */}
      {activePreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={activePreview.title}
          onClick={() => setActivePreview(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] border border-emerald-900/15 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-zinc-100 bg-[#F4FAF6] px-5 py-4">
              <div className="min-w-0">
                <h3 className="truncate text-base font-extrabold text-zinc-950">
                  {activePreview.title}
                </h3>
                <p className="tabular-nums truncate text-xs font-semibold text-zinc-600">
                  {activePreview.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePreview(null)}
                aria-label={ps.filesClosePreviewBtn}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white text-zinc-700 shadow-xs hover:bg-zinc-100"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 border-b border-zinc-100 bg-white px-5 py-3">
              {activePreview.summaryMetrics.map((m) => (
                <div key={m.label}>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase">{m.label}</p>
                  <p dir="ltr" className="tabular-nums mt-0.5 text-sm font-extrabold text-[#0B7A43]">
                    {m.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex-1 overflow-auto p-4 sm:p-5">
              {activePreview.rows.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-200 bg-[#FFF8F0]/50 p-8 text-center text-xs font-semibold text-zinc-600">
                  {activePreview.emptyMessage}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-zinc-200">
                  <table className="w-full border-collapse text-start text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-[#F4FAF6] text-zinc-700">
                        {activePreview.headers.map((h) => (
                          <th key={h} className="px-3 py-2.5 text-start font-extrabold whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {activePreview.rows.slice(0, 120).map((row, idx) => (
                        <tr key={idx} className="hover:bg-[#FFF8F0]/40">
                          {row.map((cell, cellIdx) => (
                            <td
                              key={cellIdx}
                              className="tabular-nums px-3 py-2.5 font-medium text-zinc-800 whitespace-nowrap"
                            >
                              {cell || '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {activePreview.rows.length > 120 && (
                    <p className="border-t border-zinc-100 bg-zinc-50 px-3 py-2 text-[11px] font-semibold text-zinc-500">
                      Showing first 120 rows in preview. Export CSV or JSON for all {activePreview.rows.length} rows.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 bg-[#FFF8F0] px-5 py-3">
              <button
                type="button"
                onClick={() => handleExportStatementCsv(activePreview)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0B7A43] px-4 text-xs font-extrabold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{ps.filesExportCsvBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportStatementJson(activePreview)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-orange-200 bg-white px-4 text-xs font-extrabold text-[#F97316]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{ps.filesExportJsonBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePreview(null)}
                className="min-h-[44px] rounded-xl border border-zinc-200 bg-white px-4 text-xs font-bold text-zinc-700"
              >
                {ps.filesClosePreviewBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Decrypt Encrypted Backup Prompt */}
      {pendingEncryptedRaw && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setPendingEncryptedRaw(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleUnlockEncryptedBackup(e)}
            className="w-full max-w-sm space-y-3 rounded-[22px] border border-emerald-200 bg-white p-5 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-zinc-950">Decrypt Backup File</h3>
            <p className="text-xs text-zinc-600">
              Enter your backup passphrase to verify integrity and preview records before restoring.
            </p>
            <input
              type="password"
              required
              autoFocus
              value={decryptPassphrase}
              onChange={(e) => setDecryptPassphrase(e.target.value)}
              placeholder="Backup passphrase"
              className="min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm font-semibold focus:border-[#0B7A43] focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingEncryptedRaw(null);
                  setDecryptPassphrase('');
                }}
                className="min-h-[44px] flex-1 rounded-xl border border-zinc-200 text-xs font-bold text-zinc-700"
              >
                {strings.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] flex-1 rounded-xl bg-[#0B7A43] text-xs font-bold text-white"
              >
                Decrypt &amp; Preview
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingBackup)}
        title={ps.backupConfirmTitle}
        message={
          pendingBackup
            ? `Source: ${pendingBackup.summary.app}${
                pendingBackup.summary.exportedAt
                  ? ` (${new Date(pendingBackup.summary.exportedAt).toLocaleDateString()})`
                  : ''
              }. Ready to restore ${pendingBackup.summary.goalsCount} goals, ${pendingBackup.summary.entriesCount} entries, ${pendingBackup.summary.savingsMapsCount} maps, ${pendingBackup.summary.businessEntriesCount} business entries, and ${pendingBackup.summary.homeHisabCount} Home Hisab items. Existing savings/business records will be replaced atomically (PIN & passwords stay untouched).`
            : ''
        }
        confirmLabel={ps.backupConfirmBtn}
        cancelLabel={strings.cancel}
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => setPendingBackup(null)}
      />
    </div>
  );
};
