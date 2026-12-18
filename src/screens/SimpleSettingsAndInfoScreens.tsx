import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bell,
  Camera,
  CheckCircle2,
  ChevronRight,
  Coins,
  Database,
  Download,
  EyeOff,
  Fingerprint,
  Globe,
  Headphones,
  HelpCircle,
  Info,
  KeyRound,
  Languages,
  Lock,
  LogOut,
  Phone,
  RefreshCw,
  Rocket,
  Share2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  User,
  Volume2,
} from 'lucide-react';
import { AboutApnaModal } from '../components/AboutApnaModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CountrySelectorDropdown, CurrencySelectorDropdown } from '../components/CountryCurrencyPickers';
import { OwnerUpdateManagementModal } from '../components/OwnerUpdateManagementModal';
import { AppStrings, SUPPORTED_LANGUAGES } from '../i18n/appStrings';
import { getProfileSettingsStrings } from '../i18n/profileSettingsStrings';
import { OwnerAuthSession, verifyOwnerSessionToken } from '../utils/ownerUpdateApi';
import {
  AdminCredentialRecord,
  BackupPreviewSummary,
  exportBackupJsonWithIntegrity,
  exportEncryptedBackupJson,
  getAdminCredential,
  getPrivacyAgreedAt,
  importBackupInput,
  inspectBackupInput,
  isEncryptedBackupJson,
  saveAdminCredential,
} from '../store/storage';
import {
  AppSettings,
  GoalWithProgress,
  LanguageCode,
  ReminderSettings,
  ReminderSlot,
  SavingsEntry,
  SavingsMap,
  SecuritySettings,
  SubView,
  UserProfile,
} from '../types/apna';
import {
  formatCurrency,
  getCountryOption,
  getCurrencyOption,
} from '../utils/currency';
import {
  clearLocalBiometricCredential,
  generateSalt,
  getInitials,
  hashSecret,
  isBiometricSupported,
  needsHashUpgrade,
  playSaveConfirmationSound,
  registerLocalBiometric,
  verifySecret,
} from '../utils/crypto';
import {
  ADMIN_THROTTLE_STORAGE_KEY,
  formatCooldownDuration,
  getPinThrottleStatus,
  PASSWORD_THROTTLE_STORAGE_KEY,
  PinThrottleStatus,
  recordFailedPinAttempt,
  resetPinThrottle,
} from '../utils/pinThrottle';
import { copyPublicShareUrl, getPublicShareUrl } from '../utils/shareLink';
import { validateProfilePhotoFile } from '../utils/profileFilesHelper';

/* ---------------- MODULE 3: FINTECH 4-SECTION SETTINGS SCREEN ---------------- */
type SettingsSectionTarget = Extract<SubView, { type: 'settings' }>['section'];

interface SimpleSettingsScreenProps {
  profile: UserProfile;
  appSettings: AppSettings;
  reminders: ReminderSettings;
  strings: AppStrings;
  initialSection?: SettingsSectionTarget;
  storageSummary?: {
    goalsCount: number;
    entriesCount: number;
    mapsCount: number;
    businessCount: number;
    homeHisabCount: number;
  };
  onUpdateProfile: (next: UserProfile) => void;
  onUpdateAppSettings: (next: AppSettings) => void;
  onUpdateReminders: (next: ReminderSettings) => void;
  onSyncNow?: () => Promise<void> | void;
  onOpenSecurity?: () => void;
  onOpenReminders?: () => void;
  onOpenPrivacy?: () => void;
  onDataRestored?: () => void;
  onOpenSupport: () => void;
  onSignOut?: () => void;
  onDeleteAccount?: (deleteFinancialRecords: boolean) => Promise<void> | void;
  ownerSession?: OwnerAuthSession | null;
  onOwnerSessionExpired?: () => void;
  onBack: () => void;
}

export const SimpleSettingsScreen: React.FC<SimpleSettingsScreenProps> = ({
  profile,
  appSettings,
  reminders,
  strings,
  initialSection,
  storageSummary,
  onUpdateProfile,
  onUpdateAppSettings,
  onUpdateReminders,
  onSyncNow,
  onOpenSecurity,
  onOpenReminders,
  onOpenPrivacy,
  onDataRestored,
  onOpenSupport,
  onSignOut,
  onDeleteAccount,
  ownerSession = null,
  onOwnerSessionExpired,
  onBack,
}) => {
  const ps = getProfileSettingsStrings(appSettings.language);
  const [activeEditor, setActiveEditor] = useState<'personal' | 'password' | null>(
    initialSection === 'personal' ? 'personal' : null
  );
  const [nameInput, setNameInput] = useState(profile.name);
  const [emailInput, setEmailInput] = useState(profile.email);
  const [phoneInput, setPhoneInput] = useState(profile.phone);
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [aboutOpen, setAboutOpen] = useState(false);
  const [updateManagerOpen, setUpdateManagerOpen] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<{
    rawText: string;
    passphrase?: string;
    summary: BackupPreviewSummary;
  } | null>(null);
  const [encryptExportEnabled, setEncryptExportEnabled] = useState(false);
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [pendingEncryptedRaw, setPendingEncryptedRaw] = useState<string | null>(null);
  const [decryptPassphrase, setDecryptPassphrase] = useState('');
  const [pwdThrottle, setPwdThrottle] = useState<PinThrottleStatus>(() =>
    getPinThrottleStatus(Date.now(), PASSWORD_THROTTLE_STORAGE_KEY)
  );
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (pwdThrottle.remainingMs <= 0) return;
    const timer = window.setInterval(() => {
      setPwdThrottle(getPinThrottleStatus(Date.now(), PASSWORD_THROTTLE_STORAGE_KEY));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pwdThrottle.remainingMs]);

  const isVerifiedOwner = Boolean(
    ownerSession &&
      ownerSession.authorized === true &&
      ownerSession.verifiedEmail === 'amjidattari565@gmail.com' &&
      ownerSession.ownerToken &&
      ownerSession.expiresAt > Date.now()
  );

  useEffect(() => {
    if (!ownerSession?.ownerToken) return;
    let active = true;
    void verifyOwnerSessionToken(ownerSession.ownerToken).then((valid) => {
      if (active && !valid) {
        onOwnerSessionExpired?.();
      }
    });
    return () => {
      active = false;
    };
  }, [ownerSession?.ownerToken, onOwnerSessionExpired]);

  const countryOption = getCountryOption(appSettings.countryCode);
  const currencyOption = getCurrencyOption(appSettings.currencyCode);
  const hideBalance =
    typeof appSettings.hideBalanceOnLaunch === 'boolean' ? appSettings.hideBalanceOnLaunch : true;
  const uiScale: 'standard' | 'comfortable' =
    appSettings.uiScale === 'comfortable' ? 'comfortable' : 'standard';
  const initials = getInitials(profile.name);
  const agreedAt = getPrivacyAgreedAt();

  const showSaved = (msg = 'Saved!') => {
    setError(null);
    setFeedback(msg);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => setFeedback(null), 2600);
  };

  const handleSavePersonal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      setError('Please enter your name.');
      return;
    }
    const cleanPhone = phoneInput.trim();
    if (cleanPhone && cleanPhone.replace(/\D/g, '').length < 7) {
      setError('Please enter a valid mobile number.');
      return;
    }
    onUpdateProfile({
      ...profile,
      name: nameInput.trim(),
      email: emailInput.trim(),
      phone: cleanPhone,
    });
    setActiveEditor(null);
    showSaved(ps.profileSavedMsg);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validateProfilePhotoFile(file);
    if (!validation.ok) {
      setFeedback(null);
      setError(validation.error);
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateProfile({ ...profile, photoDataUrl: reader.result });
        showSaved(ps.profileSavedMsg);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const throttleNow = getPinThrottleStatus(Date.now(), PASSWORD_THROTTLE_STORAGE_KEY);
    setPwdThrottle(throttleNow);
    if (!throttleNow.allowed) {
      setError(`Too many failed attempts. Wait ${formatCooldownDuration(throttleNow.remainingMs)}.`);
      return;
    }

    if (appSettings.passwordHash) {
      const ok = await verifySecret(oldPass, appSettings.passwordSalt, appSettings.passwordHash);
      if (!ok) {
        const nextStatus = recordFailedPinAttempt(Date.now(), PASSWORD_THROTTLE_STORAGE_KEY);
        setPwdThrottle(nextStatus);
        setError(
          nextStatus.remainingMs > 0
            ? `Incorrect password. Locked for ${formatCooldownDuration(nextStatus.remainingMs)}.`
            : `Current password does not match. ${nextStatus.attemptsBeforeCooldown} attempt(s) left.`
        );
        return;
      }
      resetPinThrottle(PASSWORD_THROTTLE_STORAGE_KEY);
      setPwdThrottle(getPinThrottleStatus(Date.now(), PASSWORD_THROTTLE_STORAGE_KEY));
    }
    if (newPass.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    const salt = generateSalt();
    const hash = await hashSecret(newPass, salt);
    onUpdateAppSettings({ ...appSettings, passwordHash: hash, passwordSalt: salt });
    setOldPass('');
    setNewPass('');
    setActiveEditor(null);
    showSaved('Password updated securely!');
  };

  const handleToggleSound = () => {
    const next = !appSettings.soundEnabled;
    onUpdateAppSettings({ ...appSettings, soundEnabled: next });
    if (next) playSaveConfirmationSound();
    showSaved(next ? strings.soundOn : strings.soundOff);
  };

  const handleSelectReminderSlot = (slot: ReminderSlot) => {
    void import('../utils/reminderScheduler').then((m) => m.requestNotificationPermission());
    onUpdateReminders({
      ...reminders,
      enabled: true,
      frequency: 'DAILY',
      slot,
      time: slot === 'SUBAH' ? '08:00' : '20:00',
    });
    showSaved(slot === 'SUBAH' ? strings.morningSubah : strings.eveningShaam);
  };

  const handleExportBackup = async () => {
    setError(null);
    try {
      let json = '';
      if (encryptExportEnabled) {
        if (exportPassphrase.trim().length < 6) {
          setError('Enter a backup passphrase of at least 6 characters for encrypted export.');
          return;
        }
        json = await exportEncryptedBackupJson(exportPassphrase.trim());
        setExportPassphrase('');
      } else {
        json = await exportBackupJsonWithIntegrity();
      }
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `apna-hisab-plus-backup-${encryptExportEnabled ? 'encrypted-' : ''}${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showSaved(ps.backupDownloadedMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export backup safely.');
    }
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Backup file is larger than the 5 MB safety limit.');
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

  const confirmBackupImport = async () => {
    if (!pendingBackup) return;
    const target = pendingBackup;
    setPendingBackup(null);
    const res = await importBackupInput(target.rawText, target.passphrase);
    if (res.ok) {
      onDataRestored?.();
      showSaved(ps.backupRestoredMsg(res.count));
    } else {
      setError(res.error);
    }
  };

  const handleShare = async () => {
    const shareUrl = getPublicShareUrl();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && shareUrl) {
      try {
        await navigator.share({
          title: 'Apna Hisab Plus',
          text: `${strings.appTitle} — ${strings.appTagline}`,
          url: shareUrl,
        });
        showSaved(strings.shareLinkCopied);
        return;
      } catch {
        // Fall back to clipboard copy
      }
    }
    const res = await copyPublicShareUrl();
    showSaved(res.ok ? strings.shareLinkCopied : strings.shareLinkCopyFallback);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white text-zinc-800 shadow-xs hover:bg-orange-50"
          aria-label={strings.back}
        >
          <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
        </button>
        <div>
          <h2 className="text-xl font-extrabold text-zinc-950">{strings.simpleSettingsTitle}</h2>
          <p className="text-xs font-medium text-zinc-500">Apna Hisab Plus · {ps.accountSettingsSub}</p>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      {/* ---------------- SECTION 1: ACCOUNT ---------------- */}
      <section className="space-y-2">
        <p className="px-1 text-[11px] font-extrabold tracking-widest text-zinc-500 uppercase">
          {ps.sectionAccount}
        </p>
        <div className="divide-y divide-zinc-100 rounded-[22px] border border-emerald-900/10 bg-white shadow-2xs">
          {/* Personal Information */}
          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#0B7A43] text-xs font-extrabold text-white">
                  {profile.photoDataUrl ? (
                    <img src={profile.photoDataUrl} alt={profile.name} className="h-full w-full object-cover" />
                  ) : (
                    <span>{initials}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-zinc-950">{ps.personalInfo}</p>
                  <p className="truncate text-xs text-zinc-500">
                    {profile.name}
                    {profile.email ? ` · ${profile.email}` : ''}
                    {profile.phone ? ` · ${profile.phone}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNameInput(profile.name);
                  setEmailInput(profile.email);
                  setPhoneInput(profile.phone);
                  setError(null);
                  setActiveEditor(activeEditor === 'personal' ? null : 'personal');
                }}
                className="min-h-[40px] shrink-0 rounded-xl border border-orange-200 bg-[#FFF8F0] px-4 text-xs font-bold text-[#F97316]"
              >
                {strings.editLabel}
              </button>
            </div>

            {activeEditor === 'personal' && (
              <form onSubmit={handleSavePersonal} className="mt-4 space-y-3 border-t border-zinc-100 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 text-xs font-bold text-[#0B7A43]"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>{ps.changePhoto}</span>
                  </button>
                  {profile.photoDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateProfile({ ...profile, photoDataUrl: undefined });
                        showSaved(ps.profileSavedMsg);
                      }}
                      className="text-xs font-bold text-red-600 hover:underline"
                    >
                      {ps.removePhoto}
                    </button>
                  )}
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-zinc-700">
                      {ps.nameFieldLabel}
                    </label>
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm font-semibold focus:border-[#0B7A43] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-zinc-700">
                      {ps.mobileFieldLabel}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="+92 300 1234567"
                      className="tabular-nums min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm font-semibold focus:border-[#0B7A43] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-zinc-700">
                    {ps.emailFieldLabel}
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="name@example.com"
                    className="min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm focus:border-[#0B7A43] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveEditor(null)}
                    className="min-h-[42px] rounded-xl border border-zinc-200 px-4 text-xs font-bold text-zinc-700"
                  >
                    {strings.cancel}
                  </button>
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-xl bg-[#0B7A43] px-5 text-xs font-bold text-white"
                  >
                    {strings.save}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Choose Your Country (Independent from Currency) */}
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#0B7A43]">
                <Globe className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-zinc-950">{ps.chooseCountry}</p>
                <p className="truncate text-xs text-zinc-500">
                  {countryOption.flag} {countryOption.countryName} · {ps.countryIndependentNote}
                </p>
              </div>
            </div>

            <CountrySelectorDropdown
              selectedCountryCode={appSettings.countryCode}
              defaultOpen={initialSection === 'country'}
              onSelectCountry={(opt) => {
                // Country selection updates countryCode ONLY (keeps current currency & manual language untouched)
                onUpdateAppSettings({
                  ...appSettings,
                  countryCode: opt.countryCode,
                });
                showSaved(`${opt.flag} ${opt.countryName}`);
              }}
            />

            {countryOption.currencyCode !== currencyOption.currencyCode && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-200 bg-[#FFF8F0] px-3 py-2 text-[11px]">
                <span className="font-semibold text-zinc-700">
                  {ps.suggestedCurrencyPrefix} {countryOption.countryName}:{' '}
                  <strong>{countryOption.currencyCode}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateAppSettings({
                      ...appSettings,
                      currencyCode: countryOption.currencyCode,
                      currencyManuallySelected: false,
                    });
                    showSaved(`${ps.currency}: ${countryOption.currencyCode}`);
                  }}
                  className="rounded-lg bg-[#0B7A43] px-2.5 py-1 text-[11px] font-bold text-white hover:brightness-105"
                >
                  {ps.useSuggestedBtn} {countryOption.currencyCode}
                </button>
              </div>
            )}
          </div>

          {/* Currency (Independent + No-Conversion Guarantee) */}
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#F97316]">
                  <Coins className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-zinc-950">{ps.currency}</p>
                  <p className="truncate text-xs text-zinc-500">
                    {currencyOption.currencyCode} ({currencyOption.displaySymbol}) — {currencyOption.currencyName}
                  </p>
                </div>
              </div>
              <span dir="ltr" className="tabular-nums shrink-0 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-[#0B7A43]">
                {formatCurrency(125000, currencyOption.currencyCode)}
              </span>
            </div>

            <CurrencySelectorDropdown
              selectedCurrencyCode={appSettings.currencyCode}
              defaultOpen={initialSection === 'currency'}
              onSelectCurrency={(curr) => {
                onUpdateAppSettings({
                  ...appSettings,
                  currencyCode: curr.currencyCode,
                  currencyManuallySelected: true,
                });
                showSaved(`${ps.currency}: ${curr.currencyCode}`);
              }}
            />

            <p className="text-[11px] font-medium leading-relaxed text-zinc-500">
              {ps.currencyNoConversionNote}
            </p>
          </div>

          {/* Language Settings (10 Languages + RTL) */}
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Languages className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-zinc-950">{ps.languageSettings}</p>
                <p className="text-xs text-zinc-500">
                  {SUPPORTED_LANGUAGES.find((l) => l.code === appSettings.language)?.nativeName ?? 'English'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SUPPORTED_LANGUAGES.map((meta) => {
                const selected = appSettings.language === meta.code;
                return (
                  <button
                    key={meta.code}
                    type="button"
                    onClick={() => {
                      onUpdateAppSettings({
                        ...appSettings,
                        language: meta.code,
                        languageExplicit: true,
                      });
                      showSaved(`${meta.nativeName} (${meta.englishName})`);
                    }}
                    className={`flex min-h-[42px] flex-col items-start justify-center rounded-xl border px-3 py-1.5 text-start transition-colors ${
                      selected
                        ? 'border-[#0B7A43] bg-[#0B7A43] text-white'
                        : 'border-emerald-200 bg-emerald-50/40 text-zinc-800 hover:bg-emerald-50'
                    }`}
                  >
                    <span className="text-xs font-extrabold leading-tight">{meta.nativeName}</span>
                    <span
                      className={`text-[10px] font-medium leading-tight ${
                        selected ? 'text-emerald-100' : 'text-zinc-500'
                      }`}
                    >
                      {meta.englishName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- SECTION 2: PREFERENCES ---------------- */}
      <section className="space-y-2">
        <p className="px-1 text-[11px] font-extrabold tracking-widest text-zinc-500 uppercase">
          {ps.sectionPreferences}
        </p>
        <div className="divide-y divide-zinc-100 rounded-[22px] border border-emerald-900/10 bg-white shadow-2xs">
          {/* Notifications */}
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#F97316]">
                  <Bell className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-zinc-950">{ps.notifications}</p>
                  <p className="text-xs text-zinc-500">
                    {reminders.enabled
                      ? reminders.slot === 'SUBAH'
                        ? strings.morningSubah
                        : strings.eveningShaam
                      : 'OFF'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reminders.enabled}
                onClick={() => {
                  const nextEnabled = !reminders.enabled;
                  if (nextEnabled) {
                    void import('../utils/reminderScheduler').then((m) => m.requestNotificationPermission());
                  }
                  onUpdateReminders({ ...reminders, enabled: nextEnabled });
                }}
                className={`relative h-8 w-14 rounded-full transition-colors ${
                  reminders.enabled ? 'bg-[#F97316]' : 'bg-zinc-200'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                    reminders.enabled ? 'translate-x-6' : ''
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleSelectReminderSlot('SUBAH')}
                className={`min-h-[42px] rounded-xl border text-xs font-bold ${
                  reminders.enabled && reminders.slot === 'SUBAH'
                    ? 'border-[#F97316] bg-[#FFF3E0] text-[#F97316]'
                    : 'border-zinc-200 bg-white text-zinc-700'
                }`}
              >
                {strings.morningSubah}
              </button>
              <button
                type="button"
                onClick={() => handleSelectReminderSlot('SHAAM')}
                className={`min-h-[42px] rounded-xl border text-xs font-bold ${
                  reminders.enabled && reminders.slot !== 'SUBAH'
                    ? 'border-[#F97316] bg-[#FFF3E0] text-[#F97316]'
                    : 'border-zinc-200 bg-white text-zinc-700'
                }`}
              >
                {strings.eveningShaam}
              </button>
            </div>

            {onOpenReminders && (
              <button
                type="button"
                onClick={onOpenReminders}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B7A43] hover:underline"
              >
                <span>{ps.openFullScheduleBtn}</span>
                <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
            )}
          </div>

          {/* Appearance: Mask Home Balance + UI Scale */}
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#0B7A43]">
                  <EyeOff className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-zinc-950">{ps.hideBalanceLabel}</p>
                  <p className="text-xs text-zinc-500">{ps.hideBalanceSub}</p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={hideBalance}
                onClick={() => {
                  onUpdateAppSettings({
                    ...appSettings,
                    hideBalanceOnLaunch: !hideBalance,
                  });
                  showSaved(ps.appearance);
                }}
                className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
                  hideBalance ? 'bg-[#0B7A43]' : 'bg-zinc-200'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                    hideBalance ? 'translate-x-6' : ''
                  }`}
                />
              </button>
            </div>

            <div className="space-y-2 border-t border-zinc-100 pt-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#F97316]" />
                <p className="text-xs font-extrabold text-zinc-800">{ps.textSizeLabel}</p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateAppSettings({ ...appSettings, uiScale: 'standard' });
                    showSaved(`${ps.textSizeLabel}: ${ps.textSizeStandard}`);
                  }}
                  className={`min-h-[42px] rounded-xl border text-xs font-bold ${
                    uiScale === 'standard'
                      ? 'border-[#0B7A43] bg-[#0B7A43] text-white'
                      : 'border-zinc-200 bg-white text-zinc-700'
                  }`}
                >
                  {ps.textSizeStandard}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateAppSettings({ ...appSettings, uiScale: 'comfortable' });
                    showSaved(`${ps.textSizeLabel}: ${ps.textSizeComfortable}`);
                  }}
                  className={`min-h-[42px] rounded-xl border text-xs font-bold ${
                    uiScale === 'comfortable'
                      ? 'border-[#0B7A43] bg-[#0B7A43] text-white'
                      : 'border-zinc-200 bg-white text-zinc-700'
                  }`}
                >
                  {ps.textSizeComfortable}
                </button>
              </div>
            </div>
          </div>

          {/* App Preferences: Sound + App Password */}
          <div className="divide-y divide-zinc-100">
            <div className="flex items-center justify-between gap-3 p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Volume2 className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-zinc-950">{strings.settingSound}</p>
                  <p className="text-xs text-zinc-500">
                    {appSettings.soundEnabled ? strings.soundOn : strings.soundOff}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={appSettings.soundEnabled}
                onClick={handleToggleSound}
                className={`relative h-8 w-14 rounded-full transition-colors ${
                  appSettings.soundEnabled ? 'bg-emerald-600' : 'bg-zinc-200'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                    appSettings.soundEnabled ? 'translate-x-6' : ''
                  }`}
                />
              </button>
            </div>

            <div className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                    <KeyRound className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-zinc-950">{strings.settingPassword}</p>
                    <p className="text-xs text-zinc-500">
                      {appSettings.passwordHash ? 'Protected (PBKDF2-SHA256)' : 'Not set yet'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setActiveEditor(activeEditor === 'password' ? null : 'password');
                  }}
                  className="min-h-[40px] rounded-xl border border-orange-200 bg-[#FFF8F0] px-4 text-xs font-bold text-[#F97316]"
                >
                  {strings.editLabel}
                </button>
              </div>
              {activeEditor === 'password' && (
                <form onSubmit={handleSavePassword} className="mt-3 space-y-2.5">
                  {appSettings.passwordHash && (
                    <input
                      type="password"
                      value={oldPass}
                      disabled={pwdThrottle.remainingMs > 0}
                      onChange={(e) => setOldPass(e.target.value)}
                      placeholder="Current Password"
                      className="min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm disabled:opacity-50"
                    />
                  )}
                  <input
                    type="password"
                    value={newPass}
                    disabled={pwdThrottle.remainingMs > 0}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="New Password (min 6 characters)"
                    className="min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={pwdThrottle.remainingMs > 0}
                    className="min-h-[44px] w-full rounded-xl bg-emerald-700 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {pwdThrottle.remainingMs > 0
                      ? `Locked (${formatCooldownDuration(pwdThrottle.remainingMs)})`
                      : strings.save}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- SECTION 3: SECURITY & PRIVACY ---------------- */}
      <section className="space-y-2">
        <p className="px-1 text-[11px] font-extrabold tracking-widest text-zinc-500 uppercase">
          {ps.sectionSecurityPrivacy}
        </p>
        <div className="divide-y divide-zinc-100 rounded-[22px] border border-emerald-900/10 bg-white shadow-2xs">
          {onOpenPrivacy && (
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="flex min-h-[64px] w-full items-center justify-between gap-3 p-4 text-start hover:bg-[#FFF8F0]/60 sm:p-5"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#0B7A43]">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-zinc-950">{ps.privacySettings}</p>
                  <p className="text-xs text-zinc-500">
                    {agreedAt
                      ? `Accepted · ${new Date(agreedAt).toLocaleDateString()}`
                      : ps.privacySettingsSub}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-zinc-400 rtl:rotate-180" />
            </button>
          )}

          {onOpenSecurity && (
            <button
              type="button"
              onClick={onOpenSecurity}
              className="flex min-h-[64px] w-full items-center justify-between gap-3 p-4 text-start hover:bg-[#FFF8F0]/60 sm:p-5"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Lock className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-zinc-950">{ps.accountSecurity}</p>
                  <p className="text-xs text-zinc-500">{ps.accountSecuritySub}</p>
                </div>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-zinc-400 rtl:rotate-180" />
            </button>
          )}

          {/* Data & Storage: Live Record Counts, Offline Sync, JSON Backup & Restore */}
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Database className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-zinc-950">{ps.dataStorage}</p>
                <p className="text-xs text-zinc-500">
                  {storageSummary
                    ? `${ps.storedRecordsSummary(
                        storageSummary.goalsCount,
                        storageSummary.entriesCount,
                        storageSummary.mapsCount,
                        storageSummary.businessCount
                      )} · ${storageSummary.homeHisabCount} Home Hisab`
                    : ps.dataStorageSub}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {onSyncNow && (
                <button
                  type="button"
                  onClick={async () => {
                    await onSyncNow();
                    showSaved(strings.offlineSyncedStatus);
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-[#0B7A43] hover:bg-emerald-100"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{ps.syncNowBtn}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleExportBackup()}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-orange-200 bg-[#FFF8F0] px-3 text-xs font-bold text-[#F97316] hover:bg-orange-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{ps.exportBackupBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-800 hover:bg-zinc-50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{ps.restoreBackupBtn}</span>
              </button>
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </div>

            <div className="space-y-2 rounded-xl border border-emerald-900/10 bg-[#FFF8F0]/60 p-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-800">
                <input
                  type="checkbox"
                  checked={encryptExportEnabled}
                  onChange={(e) => setEncryptExportEnabled(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#0B7A43]"
                />
                <span>Encrypt exported backup with passphrase (AES-256-GCM)</span>
              </label>
              {encryptExportEnabled && (
                <input
                  type="password"
                  value={exportPassphrase}
                  onChange={(e) => setExportPassphrase(e.target.value)}
                  placeholder="Enter backup passphrase (min 6 characters)"
                  className="min-h-[40px] w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold focus:border-[#0B7A43] focus:outline-none"
                />
              )}
            </div>
          </div>

          {/* Account Sign Out */}
          {onSignOut && (
            <div className="flex items-center justify-between gap-3 p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#F97316]">
                  <LogOut className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-zinc-950">{ps.signOutTitle}</p>
                  <p className="text-xs text-zinc-500">{ps.signOutSub}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[38px] shrink-0 rounded-xl border border-orange-200 bg-[#FFF8F0] px-3.5 text-xs font-bold text-[#F97316] hover:bg-orange-50"
              >
                Sign Out
              </button>
            </div>
          )}

          {/* In-App Account & Local Data Deletion */}
          {onDeleteAccount && (
            <div className="flex items-center justify-between gap-3 p-4 sm:p-5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <Trash2 className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-red-700">{ps.deleteAccountTitle}</p>
                  <p className="truncate text-xs text-zinc-500">{ps.deleteAccountSub}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                className="min-h-[38px] shrink-0 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                {ps.deleteAccountBtn}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ---------------- SECTION 4: SUPPORT ---------------- */}
      <section className="space-y-2">
        <p className="px-1 text-[11px] font-extrabold tracking-widest text-zinc-500 uppercase">
          {ps.sectionSupport}
        </p>
        <div className="divide-y divide-zinc-100 rounded-[22px] border border-emerald-900/10 bg-white shadow-2xs">
          <button
            type="button"
            onClick={onOpenSupport}
            className="flex min-h-[64px] w-full items-center justify-between gap-3 p-4 text-start hover:bg-[#FFF8F0]/60 sm:p-5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#0B7A43]">
                <HelpCircle className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-zinc-950">{ps.helpCenter}</p>
                <p className="text-xs text-zinc-500">{ps.helpCenterSub}</p>
              </div>
            </div>
            <ChevronRight className="h-4.5 w-4.5 shrink-0 text-zinc-400 rtl:rotate-180" />
          </button>

          <button
            type="button"
            onClick={onOpenSupport}
            className="flex min-h-[64px] w-full items-center justify-between gap-3 p-4 text-start hover:bg-[#FFF8F0]/60 sm:p-5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Headphones className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-zinc-950">{ps.contactSupport}</p>
                <p className="text-xs text-zinc-500">{ps.contactSupportSub}</p>
              </div>
            </div>
            <ChevronRight className="h-4.5 w-4.5 shrink-0 text-zinc-400 rtl:rotate-180" />
          </button>

          <button
            type="button"
            onClick={() => void handleShare()}
            className="flex min-h-[64px] w-full items-center justify-between gap-3 p-4 text-start hover:bg-[#FFF8F0]/60 sm:p-5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#F97316]">
                <Share2 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-zinc-950">{ps.shareApp}</p>
                <p className="text-xs text-zinc-500">{ps.shareAppSub}</p>
              </div>
            </div>
            <ChevronRight className="h-4.5 w-4.5 shrink-0 text-zinc-400 rtl:rotate-180" />
          </button>

          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="flex min-h-[64px] w-full items-center justify-between gap-3 p-4 text-start hover:bg-[#FFF8F0]/60 sm:p-5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700">
                <Info className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-zinc-950">{ps.aboutApp}</p>
                <p className="text-xs text-zinc-500">{ps.aboutAppSub}</p>
              </div>
            </div>
            <ChevronRight className="h-4.5 w-4.5 shrink-0 text-zinc-400 rtl:rotate-180" />
          </button>
        </div>
      </section>

      {/* ---------------- OWNER-ONLY APP UPDATE MANAGEMENT (VERIFIED BACKEND CLAIMS ONLY) ---------------- */}
      {isVerifiedOwner && ownerSession && (
        <section className="space-y-2">
          <p className="px-1 text-[11px] font-extrabold tracking-widest text-[#0B7A43] uppercase">
            {ps.ownerVerifiedBadge}
          </p>
          <div className="rounded-[22px] border border-emerald-700/20 bg-white shadow-2xs">
            <button
              type="button"
              onClick={() => setUpdateManagerOpen(true)}
              className="flex min-h-[68px] w-full items-center justify-between gap-3 p-4 text-start hover:bg-emerald-50/50 sm:p-5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#0B7A43]">
                  <Rocket className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-zinc-950">
                    {ps.appUpdateManagement}
                  </p>
                  <p className="truncate text-xs text-zinc-500">{ps.appUpdateManagementSub}</p>
                </div>
              </div>
              <ChevronRight className="h-4.5 w-4.5 shrink-0 text-zinc-400 rtl:rotate-180" />
            </button>
          </div>
        </section>
      )}

      {isVerifiedOwner && ownerSession && (
        <OwnerUpdateManagementModal
          open={updateManagerOpen}
          ownerSession={ownerSession}
          onClose={() => setUpdateManagerOpen(false)}
          onSessionExpired={() => onOwnerSessionExpired?.()}
        />
      )}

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
              This backup is AES-256-GCM encrypted. Enter the backup passphrase to verify integrity and preview records.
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
                className="min-h-[42px] flex-1 rounded-xl border border-zinc-200 text-xs font-bold text-zinc-700"
              >
                {strings.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[42px] flex-1 rounded-xl bg-[#0B7A43] text-xs font-bold text-white"
              >
                Decrypt & Preview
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
        onConfirm={() => void confirmBackupImport()}
        onCancel={() => setPendingBackup(null)}
      />

      {deleteModalOpen && onDeleteAccount && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[22px] border border-red-100 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <Trash2 className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-base font-extrabold text-zinc-950">{ps.deleteAccountConfirmTitle}</h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600">{ps.deleteAccountConfirmMsg}</p>
              </div>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  setDeleteModalOpen(false);
                  await onDeleteAccount(false);
                  showSaved(ps.deleteAccountDoneMsg);
                }}
                className="min-h-[44px] w-full rounded-xl border border-orange-200 bg-[#FFF8F0] px-4 text-xs font-bold text-[#F97316] hover:bg-orange-50"
              >
                {ps.deleteAccountOnlyBtn}
              </button>
              <button
                type="button"
                onClick={async () => {
                  setDeleteModalOpen(false);
                  await onDeleteAccount(true);
                }}
                className="min-h-[44px] w-full rounded-xl bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700"
              >
                {ps.deleteAccountAndDataBtn}
              </button>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="min-h-[42px] w-full rounded-xl border border-zinc-200 bg-white px-4 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
              >
                {strings.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      <AboutApnaModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        onOpenPrivacy={() => {
          setAboutOpen(false);
          onOpenPrivacy?.();
        }}
        strings={strings}
        ps={ps}
      />
    </div>
  );
};

/* ---------------- MODULE 4A: PRIVACY POLICY & DATA DISCLOSURES SCREEN ---------------- */
export const PrivacyPolicyScreen: React.FC<{
  strings: AppStrings;
  onBack: () => void;
}> = ({ strings, onBack }) => {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white text-zinc-800 shadow-xs hover:bg-orange-50"
          aria-label={strings.back}
        >
          <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
        </button>
        <h2 className="text-xl font-extrabold text-zinc-950">{strings.privacyPolicyTitle}</h2>
      </div>

      <section className="rounded-[20px] border border-emerald-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <h3 className="text-base font-extrabold text-zinc-950">Apna Hisab Plus · Apna Paisa, Apni Bachat</h3>
            <p className="text-xs font-semibold text-emerald-700">Offline-First Personal Ledger · v1.2.0</p>
          </div>
        </div>

        <p
          className="rounded-2xl bg-[#E8F5E9] p-5 text-base font-bold leading-loose text-emerald-950"
          dir="rtl"
        >
          {strings.privacyPolicyUrdu}
        </p>

        <p className="text-sm leading-relaxed text-zinc-600">{strings.privacyPolicyEnglish}</p>

        <div className="space-y-3 rounded-2xl border border-zinc-200 bg-[#FFF8F0]/60 p-4 text-xs leading-relaxed text-zinc-700">
          <div>
            <p className="font-extrabold text-zinc-950">1. Encrypted Local Storage &amp; Backups</p>
            <p>
              All savings goals, categories, Savings Maps, Home Hisab entries, Business Khata logs,
              and PIN/password hashes are encrypted at rest on your device using AES-256-GCM (backed
              by hardware AndroidKeyStore on Android and non-extractable keys on web) with a local
              IndexedDB recovery mirror. No financial records leave your device unless you manually
              export a JSON backup file or explicitly configure a custom HTTPS sync endpoint in a
              self-hosted build.
            </p>
          </div>
          <div>
            <p className="font-extrabold text-zinc-950">2. Optional Sign-In &amp; Network Requests</p>
            <p>
              If Google Sign-In is configured on your build, OAuth scopes (openid, email, profile)
              are verified directly with Google APIs (and the configured app backend for authorized
              owner release verification) solely to display your signed-in identity and verify
              owner access. Your Google password is never seen or stored. Local PINs, passwords, and
              passcodes stay on your device as salted PBKDF2-SHA256 hashes.
            </p>
          </div>
          <div>
            <p className="font-extrabold text-zinc-950">3. Device Permissions &amp; Biometrics</p>
            <p>
              Notification and Vibration permissions (POST_NOTIFICATIONS, VIBRATE) are used strictly
              for your scheduled savings reminders. Network access (INTERNET) is used only when you
              choose Google Sign-In, check release metadata, or enable a custom HTTPS sync endpoint.
              Biometric unlock uses on-device Android BiometricPrompt / WebAuthn cryptography; raw
              fingerprint or face templates never leave your hardware sensor.
            </p>
          </div>
          <div>
            <p className="font-extrabold text-zinc-950">4. Advertising Status &amp; Zero Data Selling</p>
            <p>
              Advertising remains disabled (ADS_ENABLED = false), zero advertising SDKs are bundled,
              no AdMob App ID is declared in the manifest, and the Android Advertising ID permission
              (com.google.android.gms.permission.AD_ID) is removed from builds. Apna Hisab Plus
              never sells or rents your personal financial entries.
            </p>
          </div>
          <div>
            <p className="font-extrabold text-zinc-950">5. Account Deletion &amp; Children&rsquo;s Privacy</p>
            <p>
              Apna Hisab Plus is a financial bookkeeping utility for general audiences (13+) and is
              not directed to children under 13. You can remove your account credentials while keeping
              your local ledger, or permanently wipe all encrypted financial records, IndexedDB
              mirrors, biometric enrollments, and AndroidKeyStore vault keys anytime via Profile
              &rarr; Delete Account &amp; Data (or Settings &rarr; Delete Account &amp; Data). Web
              policy &amp; deletion guides are also served at{' '}
              <span dir="ltr" className="font-mono">/privacy-policy</span> and{' '}
              <span dir="ltr" className="font-mono">/account-deletion</span>.
            </p>
          </div>
          <div>
            <p className="font-extrabold text-zinc-950">6. Contact &amp; Package Identity</p>
            <p>
              Apna Hisab Plus (<span dir="ltr" className="font-mono">com.apnahisabplus.app</span>) · Support
              &amp; Privacy Inquiries:{' '}
              <span dir="ltr" className="font-mono">amjidattari565@gmail.com</span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

/* ---------------- MODULE 4D: SECURITY SETTINGS (4-DIGIT PIN + BIOMETRIC) ---------------- */
export const SecurityPreferencesScreen: React.FC<{
  security: SecuritySettings;
  userLabel: string;
  strings: AppStrings;
  onUpdateSecurity: (next: SecuritySettings) => boolean | void;
  onBack: () => void;
}> = ({ security, userLabel, strings, onUpdateSecurity, onBack }) => {
  const [pinMode, setPinMode] = useState<'set' | 'change' | 'disable' | null>(null);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [throttleStatus, setThrottleStatus] = useState<PinThrottleStatus>(() =>
    getPinThrottleStatus()
  );

  useEffect(() => {
    isBiometricSupported().then(setBiometricAvailable);
  }, []);

  useEffect(() => {
    if (throttleStatus.allowed) return;
    const timer = window.setInterval(() => {
      setThrottleStatus(getPinThrottleStatus());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [throttleStatus.allowed]);

  const requiresOldPin = pinMode === 'change' || pinMode === 'disable';
  const pinVerifyBlocked = requiresOldPin && !throttleStatus.allowed;

  const handleCancelPinMode = () => {
    setPinMode(null);
    setOldPin('');
    setNewPin('');
    setConfirmPin('');
    setError(null);
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (pinMode === 'disable' || pinMode === 'change') {
      const currentStatus = getPinThrottleStatus();
      setThrottleStatus(currentStatus);
      if (!currentStatus.allowed) {
        setError(
          `Too many incorrect PIN attempts. Please wait ${formatCooldownDuration(
            currentStatus.remainingMs
          )} before retrying.`
        );
        return;
      }

      const ok = await verifySecret(oldPin, security.pinSalt, security.pinHash);
      if (!ok) {
        const nextStatus = recordFailedPinAttempt();
        setThrottleStatus(nextStatus);
        setOldPin('');
        if (!nextStatus.allowed) {
          setError(
            `Too many incorrect PIN attempts. Locked for ${formatCooldownDuration(
              nextStatus.remainingMs
            )}.`
          );
        } else {
          setError(
            `${strings.wrongPinError} (${nextStatus.attemptsBeforeCooldown} ${
              nextStatus.attemptsBeforeCooldown === 1 ? 'attempt' : 'attempts'
            } remaining before cooldown)`
          );
        }
        return;
      }

      resetPinThrottle();
      setThrottleStatus(getPinThrottleStatus());
    }

    if (pinMode === 'disable') {
      const saved = onUpdateSecurity({
        pinEnabled: false,
        pinHash: '',
        pinSalt: '',
        biometricEnabled: false,
        biometricCredentialId: undefined,
        biometricPublicKeySpki: undefined,
        biometricPublicKeyAlg: undefined,
        biometricProvider: undefined,
      });
      if (saved === false) {
        setError(strings.storageSaveError);
        return;
      }
      await clearLocalBiometricCredential();
      setOldPin('');
      setPinMode(null);
      setFeedback('4-Digit PIN Lock disabled.');
      return;
    }

    if (!/^\d{4}$/.test(newPin)) {
      setError(strings.pinMustBe4Digits);
      return;
    }
    if (newPin !== confirmPin) {
      setError('PINs do not match.');
      return;
    }

    const salt = generateSalt();
    const hash = await hashSecret(newPin, salt);
    const saved = onUpdateSecurity({
      ...security,
      pinEnabled: true,
      pinHash: hash,
      pinSalt: salt,
    });
    if (saved === false) {
      setError(strings.storageSaveError);
      return;
    }
    resetPinThrottle();
    setThrottleStatus(getPinThrottleStatus());
    setOldPin('');
    setNewPin('');
    setConfirmPin('');
    setPinMode(null);
    setFeedback('4-Digit PIN saved securely (PBKDF2-SHA256)!');
  };

  const handleToggleBiometric = async () => {
    setError(null);
    setFeedback(null);
    if (!security.pinEnabled) {
      setError('Please enable a 4-Digit PIN first as a secure fallback.');
      return;
    }
    if (security.biometricEnabled) {
      const saved = onUpdateSecurity({
        ...security,
        biometricEnabled: false,
        biometricCredentialId: undefined,
        biometricPublicKeySpki: undefined,
        biometricPublicKeyAlg: undefined,
        biometricProvider: undefined,
      });
      if (saved === false) {
        setError(strings.storageSaveError);
        return;
      }
      await clearLocalBiometricCredential();
      setFeedback('Biometric lock disabled.');
      return;
    }
    const reg = await registerLocalBiometric(userLabel);
    if (!reg) {
      setError(
        'Biometric verification or hardware credential enrollment failed or is unavailable on this device. Your 4-digit PIN remains active.'
      );
      return;
    }

    const saved = onUpdateSecurity({
      ...security,
      biometricEnabled: true,
      biometricCredentialId: reg.credentialId,
      biometricPublicKeySpki: reg.publicKeySpki,
      biometricPublicKeyAlg: reg.publicKeyAlg,
      biometricProvider: reg.provider,
    });
    if (saved === false) {
      await clearLocalBiometricCredential();
      setError(strings.storageSaveError);
      return;
    }
    setFeedback(
      reg.provider === 'android_keystore'
        ? 'Hardware-backed Fingerprint / Biometric lock enabled!'
        : 'Fingerprint / Biometric lock enabled!'
    );
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white text-zinc-800 shadow-xs hover:bg-orange-50"
          aria-label={strings.back}
        >
          <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
        </button>
        <h2 className="text-xl font-extrabold text-zinc-950">{strings.securityTitle}</h2>
      </div>

      {feedback && (
        <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-2xl bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      <div className="divide-y divide-zinc-100 rounded-[20px] bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-zinc-950">{strings.pinLockLabel}</p>
              <p className="text-xs text-zinc-500">
                {security.pinEnabled ? 'Enabled (Encrypted Hash)' : 'Disabled'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setFeedback(null);
              setOldPin('');
              setNewPin('');
              setConfirmPin('');
              setThrottleStatus(getPinThrottleStatus());
              setPinMode(security.pinEnabled ? 'disable' : 'set');
            }}
            className={`min-h-[40px] rounded-xl px-4 text-xs font-bold ${
              security.pinEnabled
                ? 'border border-red-200 bg-red-50 text-red-700'
                : 'bg-emerald-700 text-white'
            }`}
          >
            {security.pinEnabled ? 'Disable PIN' : 'Enable PIN'}
          </button>
        </div>

        {security.pinEnabled && (
          <div className="flex items-center justify-between gap-3 p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#F97316]">
                <KeyRound className="h-5 w-5" />
              </span>
              <p className="text-sm font-extrabold text-zinc-950">{strings.changePinLabel}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setFeedback(null);
                setOldPin('');
                setNewPin('');
                setConfirmPin('');
                setThrottleStatus(getPinThrottleStatus());
                setPinMode('change');
              }}
              className="min-h-[40px] rounded-xl border border-orange-200 bg-[#FFF8F0] px-4 text-xs font-bold text-[#F97316]"
            >
              Change PIN
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Fingerprint className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-zinc-950">{strings.biometricLockLabel}</p>
              <p className="text-xs text-zinc-500">
                {biometricAvailable
                  ? 'Strong device biometric authenticator detected'
                  : 'Requires Android BiometricPrompt / WebAuthn platform biometric'}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={security.biometricEnabled}
            onClick={handleToggleBiometric}
            className={`relative h-8 w-14 rounded-full transition-colors ${
              security.biometricEnabled ? 'bg-emerald-600' : 'bg-zinc-200'
            }`}
          >
            <span
              className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                security.biometricEnabled ? 'translate-x-6' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {pinMode && (
        <form onSubmit={handlePinSubmit} className="space-y-3 rounded-[20px] bg-white p-5 shadow-sm">
          <h3 className="text-sm font-extrabold text-zinc-950">
            {pinMode === 'disable'
              ? 'Verify Current PIN to Disable'
              : pinMode === 'change'
                ? 'Change 4-Digit PIN'
                : 'Set 4-Digit PIN'}
          </h3>

          {pinVerifyBlocked && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
              Too many failed PIN attempts. Try again in{' '}
              <span dir="ltr" className="tabular-nums">
                {formatCooldownDuration(throttleStatus.remainingMs)}
              </span>
              .
            </div>
          )}

          {requiresOldPin && (
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={oldPin}
              disabled={pinVerifyBlocked}
              onChange={(e) => setOldPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Current 4-digit PIN"
              className="tabular-nums min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm font-bold disabled:opacity-50"
            />
          )}

          {pinMode !== 'disable' && (
            <>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                disabled={pinVerifyBlocked}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="New 4-digit PIN"
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm font-bold disabled:opacity-50"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={confirmPin}
                disabled={pinVerifyBlocked}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Confirm 4-digit PIN"
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm font-bold disabled:opacity-50"
              />
            </>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pinVerifyBlocked}
              className="min-h-[44px] flex-1 rounded-xl bg-emerald-700 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pinVerifyBlocked
                ? `Locked (${formatCooldownDuration(throttleStatus.remainingMs)})`
                : strings.save}
            </button>
            <button
              type="button"
              onClick={handleCancelPinMode}
              className="min-h-[44px] rounded-xl border border-zinc-200 px-4 text-xs font-bold"
            >
              {strings.cancel}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

/* ---------------- MODULE 4E: FOUNDER ADMIN PANEL (MASTER ADMIN ONLY) ---------------- */
const AUTHORIZED_OWNER_EMAIL = 'amjidattari565@gmail.com';

export const FounderAdminPanelScreen: React.FC<{
  goals: GoalWithProgress[];
  entries: SavingsEntry[];
  maps: SavingsMap[];
  ownerSession?: OwnerAuthSession | null;
  isDemoMode?: boolean;
  strings: AppStrings;
  onBack: () => void;
}> = ({ goals, entries, maps, ownerSession = null, isDemoMode = false, strings, onBack }) => {
  const [adminCred, setAdminCred] = useState<AdminCredentialRecord | null>(() =>
    isDemoMode ? null : getAdminCredential()
  );
  // Session lives strictly in React memory and additionally requires verified Google owner claims
  const [authenticated, setAuthenticated] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [throttleStatus, setThrottleStatus] = useState<PinThrottleStatus>(() =>
    getPinThrottleStatus(Date.now(), ADMIN_THROTTLE_STORAGE_KEY)
  );

  const hasVerifiedOwnerSession = Boolean(
    ownerSession &&
      ownerSession.authorized === true &&
      ownerSession.verifiedEmail.trim().toLowerCase() === AUTHORIZED_OWNER_EMAIL &&
      ownerSession.ownerToken &&
      ownerSession.expiresAt > Date.now()
  );

  useEffect(() => {
    if (throttleStatus.remainingMs <= 0) return;
    const timer = window.setInterval(() => {
      setThrottleStatus(getPinThrottleStatus(Date.now(), ADMIN_THROTTLE_STORAGE_KEY));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [throttleStatus.remainingMs]);

  const handleClaimOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isDemoMode) {
      setError('Admin panel is unavailable in public demo mode.');
      return;
    }

    if (!hasVerifiedOwnerSession) {
      setError(
        `Master Admin access requires signing in with the verified owner Google account (${AUTHORIZED_OWNER_EMAIL}).`
      );
      return;
    }

    const currentThrottle = getPinThrottleStatus(Date.now(), ADMIN_THROTTLE_STORAGE_KEY);
    setThrottleStatus(currentThrottle);
    if (!currentThrottle.allowed) {
      setError(
        `Too many failed admin attempts. Try again in ${formatCooldownDuration(currentThrottle.remainingMs)}.`
      );
      return;
    }

    const cleanEmail = emailInput.trim().toLowerCase();
    if (cleanEmail !== AUTHORIZED_OWNER_EMAIL || passcodeInput.length < 8) {
      const next = recordFailedPinAttempt(Date.now(), ADMIN_THROTTLE_STORAGE_KEY);
      setThrottleStatus(next);
      setError('Enter the authorized Master Admin email and passcode (at least 8 characters).');
      return;
    }

    if (!adminCred) {
      // First-run Master Admin claim is locked exclusively to verified Google owner claims
      const salt = generateSalt();
      const hash = await hashSecret(passcodeInput, salt);
      const record: AdminCredentialRecord = {
        email: AUTHORIZED_OWNER_EMAIL,
        passcodeHash: hash,
        passcodeSalt: salt,
      };
      saveAdminCredential(record);
      resetPinThrottle(ADMIN_THROTTLE_STORAGE_KEY);
      setThrottleStatus(getPinThrottleStatus(Date.now(), ADMIN_THROTTLE_STORAGE_KEY));
      setAdminCred(record);
      setAuthenticated(true);
      setPasscodeInput('');
      return;
    }

    if (cleanEmail !== adminCred.email) {
      const next = recordFailedPinAttempt(Date.now(), ADMIN_THROTTLE_STORAGE_KEY);
      setThrottleStatus(next);
      setError('Master Admin authentication failed.');
      return;
    }
    const ok = await verifySecret(passcodeInput, adminCred.passcodeSalt, adminCred.passcodeHash);
    if (!ok) {
      const next = recordFailedPinAttempt(Date.now(), ADMIN_THROTTLE_STORAGE_KEY);
      setThrottleStatus(next);
      setError(
        next.remainingMs > 0
          ? `Incorrect admin passcode. Locked for ${formatCooldownDuration(next.remainingMs)}.`
          : 'Master Admin authentication failed.'
      );
      return;
    }
    resetPinThrottle(ADMIN_THROTTLE_STORAGE_KEY);
    setThrottleStatus(getPinThrottleStatus(Date.now(), ADMIN_THROTTLE_STORAGE_KEY));
    if (needsHashUpgrade(adminCred.passcodeHash)) {
      try {
        const nextSalt = generateSalt();
        const nextHash = await hashSecret(passcodeInput, nextSalt);
        const upgradedRecord: AdminCredentialRecord = {
          ...adminCred,
          passcodeSalt: nextSalt,
          passcodeHash: nextHash,
        };
        saveAdminCredential(upgradedRecord);
        setAdminCred(upgradedRecord);
      } catch {
        // Non-blocking upgrade
      }
    }
    setAuthenticated(true);
    setPasscodeInput('');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white text-zinc-800 shadow-xs hover:bg-orange-50"
          aria-label={strings.back}
        >
          <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
        </button>
        <h2 className="text-xl font-extrabold text-zinc-950">{strings.adminPanelTitle}</h2>
      </div>

      {!authenticated ? (
        <form onSubmit={handleClaimOrLogin} className="space-y-4 rounded-[20px] bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <ShieldAlert className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-zinc-950">
                {adminCred ? 'Master Admin Authentication' : 'Claim Master Admin Access'}
              </h3>
              <p className="text-xs text-zinc-500">
                {!hasVerifiedOwnerSession
                  ? `Verified owner Google Sign-In (${AUTHORIZED_OWNER_EMAIL}) is required.`
                  : adminCred
                    ? 'Only the authenticated Master Admin can access administrative permissions.'
                    : 'Set an 8+ character secondary passcode for your verified owner account.'}
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <input
            type="email"
            value={emailInput}
            disabled={!hasVerifiedOwnerSession || throttleStatus.remainingMs > 0}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="Master Admin Email"
            className="min-h-[44px] w-full rounded-xl border border-zinc-200 px-3.5 text-sm disabled:opacity-50"
          />
          <input
            type="password"
            value={passcodeInput}
            disabled={!hasVerifiedOwnerSession || throttleStatus.remainingMs > 0}
            onChange={(e) => setPasscodeInput(e.target.value)}
            placeholder="Master Admin Passcode (min 8 chars)"
            className="min-h-[44px] w-full rounded-xl border border-zinc-200 px-3.5 text-sm disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!hasVerifiedOwnerSession || throttleStatus.remainingMs > 0}
            className="min-h-[46px] w-full rounded-xl bg-emerald-700 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {throttleStatus.remainingMs > 0
              ? `Locked (${formatCooldownDuration(throttleStatus.remainingMs)})`
              : adminCred
                ? 'Authenticate Master Admin'
                : 'Claim Master Admin'}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <section className="rounded-[20px] bg-gradient-to-br from-emerald-800 to-emerald-700 p-6 text-white shadow-sm">
            <p className="text-xs font-semibold text-emerald-100">Authenticated Master Admin</p>
            <h3 className="mt-1 text-2xl font-extrabold">{strings.founderLabel}</h3>
            <p className="mt-1 text-xs text-emerald-100">{adminCred?.email}</p>
          </section>

          <section className="grid grid-cols-3 gap-3">
            <div className="rounded-[20px] bg-white p-4 shadow-sm">
              <p className="text-xs text-zinc-500">Goals</p>
              <p className="tabular-nums mt-1 text-xl font-extrabold text-zinc-950">{goals.length}</p>
            </div>
            <div className="rounded-[20px] bg-white p-4 shadow-sm">
              <p className="text-xs text-zinc-500">Savings Maps</p>
              <p className="tabular-nums mt-1 text-xl font-extrabold text-zinc-950">{maps.length}</p>
            </div>
            <div className="rounded-[20px] bg-white p-4 shadow-sm">
              <p className="text-xs text-zinc-500">Entries</p>
              <p className="tabular-nums mt-1 text-xl font-extrabold text-zinc-950">{entries.length}</p>
            </div>
          </section>

          <button
            type="button"
            onClick={() => setAuthenticated(false)}
            className="min-h-[46px] w-full rounded-xl border border-zinc-200 bg-white text-xs font-bold text-zinc-800"
          >
            Lock Admin Session
          </button>
        </div>
      )}
    </div>
  );
};

/* ---------------- DRAWER EXTRA SCREENS (Approvals, Rewards, Support) ---------------- */
export const ApprovalsAndInfoScreen: React.FC<{
  mode: 'approvals' | 'rewards' | 'support';
  goals: GoalWithProgress[];
  maps: SavingsMap[];
  isDemoMode?: boolean;
  strings: AppStrings;
  onOpenAdminGate: () => void;
  onBack: () => void;
}> = ({ mode, goals, maps, isDemoMode = false, strings, onOpenAdminGate, onBack }) => {
  const agreedAt = isDemoMode ? null : getPrivacyAgreedAt();
  const completedGoals = goals.filter((g) => g.isCompleted).length;
  const completedBoxes = maps.reduce(
    (sum, m) => sum + m.boxes.filter((b) => b.completed).length,
    0
  );
  const totalMapSaved = maps.reduce(
    (sum, m) => sum + m.boxes.filter((b) => b.completed).reduce((s, b) => s + b.amount, 0),
    0
  );

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white text-zinc-800 shadow-xs hover:bg-orange-50"
          aria-label={strings.back}
        >
          <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
        </button>
        <h2 className="text-xl font-extrabold text-zinc-950">
          {mode === 'approvals'
            ? strings.drawerApprovals
            : mode === 'rewards'
              ? strings.drawerRewards
              : strings.drawerCustomerSupport}
        </h2>
      </div>

      {mode === 'approvals' && (
        <div className="space-y-4 rounded-[20px] bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-700" />
            <div>
              <h3 className="text-sm font-extrabold text-zinc-950">Offline Transparency Approval</h3>
              <p className="text-xs text-zinc-500">
                {agreedAt ? `Accepted on ${new Date(agreedAt).toLocaleDateString()}` : 'Pending'}
              </p>
            </div>
          </div>
          <p className="rounded-2xl bg-emerald-50 p-4 text-sm font-bold text-emerald-900" dir="rtl">
            {strings.welcomePopupText}
          </p>
          <button
            type="button"
            onClick={onOpenAdminGate}
            className="text-xs font-semibold text-zinc-500 underline hover:text-zinc-800"
          >
            Master Admin Access
          </button>
        </div>
      )}

      {mode === 'rewards' && (
        <div className="space-y-4 rounded-[20px] bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <Award className="h-7 w-7 text-[#F97316]" />
            <div>
              <h3 className="text-base font-extrabold text-zinc-950">Bachat Milestones</h3>
              <p className="text-xs text-zinc-500">Your offline consistency achievements</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#E8F5E9] p-4">
              <p className="text-xs text-zinc-600">Completed Goals</p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-emerald-900">
                {completedGoals}
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFF3E0] p-4">
              <p className="text-xs text-zinc-600">Savings Map Ticks</p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#F97316]">
                {completedBoxes}
              </p>
            </div>
          </div>
          <p className="tabular-nums text-xs font-semibold text-zinc-600">
            Total Saved via Savings Maps: {formatCurrency(totalMapSaved)}
          </p>
        </div>
      )}

      {mode === 'support' && (
        <div className="space-y-4 rounded-[20px] bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <Headphones className="h-6 w-6 text-emerald-700" />
            <div>
              <h3 className="text-base font-extrabold text-zinc-950">{strings.drawerCustomerSupport}</h3>
              <p className="text-xs text-zinc-500">Madad aur Rahnumai (100% Offline Help)</p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-zinc-600">
            Apna Hisab Plus is a 100% offline personal savings and business hisab planner. For backups, use Settings → Export JSON Backup to save your records safely before switching devices.
          </p>
          <div className="rounded-2xl bg-[#FFF8F0] p-4 text-xs text-zinc-700 space-y-1">
            <p className="font-bold text-zinc-950">Quick Tips:</p>
            <p>• Tap any goal card on Home to set target amount and add savings.</p>
            <p>• Use Flexible Savings Map for EasyPaisa-style denomination tick boxes.</p>
            <p>• Enable 4-Digit PIN in Security Preferences to protect your records.</p>
          </div>
        </div>
      )}
    </div>
  );
};
