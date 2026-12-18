import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Camera,
  CheckCircle2,
  ChevronRight,
  Coins,
  FolderArchive,
  Globe,
  HelpCircle,
  Info,
  Languages,
  Lock,
  LogOut,
  Mail,
  Pencil,
  Phone,
  Settings,
  Share2,
  SlidersHorizontal,
  Trash2,
  User,
} from 'lucide-react';
import { AboutApnaModal } from '../components/AboutApnaModal';
import { ApnaLogo } from '../components/ApnaLogo';
import { AppStrings, SUPPORTED_LANGUAGES } from '../i18n/appStrings';
import { getProfileSettingsStrings } from '../i18n/profileSettingsStrings';
import {
  AppSettings,
  LanguageCode,
  ReminderFrequency,
  ReminderSettings,
  SubView,
  UserProfile,
} from '../types/apna';
import { getCountryOption, getCurrencyOption } from '../utils/currency';
import { getInitials } from '../utils/crypto';
import { validateProfilePhotoFile } from '../utils/profileFilesHelper';
import { copyPublicShareUrl, getPublicShareUrl } from '../utils/shareLink';

type SettingsSectionTarget = Extract<SubView, { type: 'settings' }>['section'];

/* ---------------- PREMIUM FINTECH PROFILE SCREEN ---------------- */
interface ProfileScreenProps {
  profile: UserProfile;
  appSettings?: AppSettings;
  reminders?: ReminderSettings;
  countryCode?: string;
  currencyCode?: string;
  isDemoMode?: boolean;
  filesSummary?: {
    totalRecords: number;
  };
  strings: AppStrings;
  onUpdateProfile: (next: UserProfile) => void;
  onUpdateAppSettings?: (next: AppSettings) => void;
  onOpenSimpleSettings: (section?: SettingsSectionTarget) => void;
  onOpenProfileFiles?: (category?: 'all' | 'backups' | 'statements' | 'legal') => void;
  onOpenSecurity?: () => void;
  onOpenReminders?: () => void;
  onOpenPrivacy?: () => void;
  onOpenSupport?: () => void;
  onSignOut?: () => void;
  onDeleteAccount?: (deleteFinancialRecords: boolean) => Promise<void> | void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  appSettings,
  reminders,
  countryCode,
  currencyCode,
  isDemoMode = false,
  filesSummary,
  strings,
  onUpdateProfile,
  onOpenSimpleSettings,
  onOpenProfileFiles,
  onOpenSecurity,
  onOpenReminders,
  onOpenPrivacy,
  onOpenSupport,
  onSignOut,
  onDeleteAccount,
}) => {
  const activeLang: LanguageCode = appSettings?.language ?? 'en';
  const ps = getProfileSettingsStrings(activeLang);

  const displayName = isDemoMode
    ? 'Demo User'
    : profile.name?.trim() || 'Apna Hisab Plus User';

  const displayEmail = isDemoMode
    ? 'demo@apna.local'
    : profile.email?.trim() || '';

  const [editing, setEditing] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [name, setName] = useState(displayName);
  const [email, setEmail] = useState(displayEmail);
  const [phone, setPhone] = useState(profile.phone || '');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const activeCountry = getCountryOption(appSettings?.countryCode ?? countryCode);
  const activeCurrency = getCurrencyOption(appSettings?.currencyCode ?? currencyCode);
  const activeLangMeta =
    SUPPORTED_LANGUAGES.find((l) => l.code === activeLang) ?? SUPPORTED_LANGUAGES[1];
  const initials = getInitials(displayName);

  const notify = (msg: string) => {
    setError(null);
    setFeedback(msg);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 2600);
  };

  const handleOpenEditor = () => {
    setName(displayName);
    setEmail(displayEmail);
    setPhone(profile.phone || '');
    setError(null);
    setEditing((prev) => !prev);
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
        notify(ps.profileSavedMsg);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    onUpdateProfile({
      ...profile,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
    });
    setEditing(false);
    notify(ps.profileSavedMsg);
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
        notify(strings.shareLinkCopied);
        return;
      } catch {
        // Fall through to clipboard copy if native share dismissed/unavailable
      }
    }
    const res = await copyPublicShareUrl();
    notify(res.ok ? strings.shareLinkCopied : strings.shareLinkCopyFallback);
  };

  const MenuRow: React.FC<{
    icon: typeof User;
    iconToneClass: string;
    title: string;
    subtitle?: string;
    onClick: () => void;
    trailingText?: string;
  }> = ({ icon: Icon, iconToneClass, title, subtitle, onClick, trailingText }) => (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-[#FFF8F0]/70 active:bg-emerald-50/40 sm:px-5"
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconToneClass}`}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-zinc-950">{title}</p>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs font-medium text-zinc-500">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {trailingText && (
          <span className="max-w-[115px] truncate text-xs font-bold text-[#0B7A43]">
            {trailingText}
          </span>
        )}
        <ChevronRight className="h-4.5 w-4.5 shrink-0 text-zinc-400 rtl:rotate-180" />
      </div>
    </button>
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {/* Premium Green FinTech Profile Header Card */}
      <section className="overflow-hidden rounded-[24px] border border-emerald-900/10 bg-white shadow-sm">
        <div className="bg-gradient-to-br from-[#0B7A43] via-[#0C8247] to-[#086236] px-5 pt-5 pb-6 text-white sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <ApnaLogo variant="inline" tone="light" iconSizeClass="h-8 w-8" showSubtitles={false} />
            <button
              type="button"
              onClick={handleOpenEditor}
              aria-label={ps.editProfile}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-xs font-bold text-white transition-colors hover:bg-white/25"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{ps.editProfile}</span>
            </button>
          </div>

          <div className="mt-5 flex items-center gap-4">
            <div className="relative shrink-0">
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 border-white/80 bg-emerald-950/35 text-xl font-extrabold text-white shadow-sm sm:h-18 sm:w-18">
                {profile.photoDataUrl ? (
                  <img
                    src={profile.photoDataUrl}
                    alt={displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                aria-label={ps.changePhoto}
                title={ps.changePhoto}
                className="absolute -bottom-1 -end-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#F97316] text-white shadow-xs transition-transform hover:scale-105"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xl font-extrabold tracking-tight text-white">
                {displayName}
              </h2>
              {displayEmail && (
                <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-emerald-100">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span dir="ltr" className="truncate">
                    {displayEmail}
                  </span>
                </p>
              )}
              {profile.phone && (
                <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-emerald-100">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span dir="ltr" className="tabular-nums truncate">
                    {profile.phone}
                  </span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Clean Unboxed Region & Preferences Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F4FAF6] px-5 py-3 text-xs sm:px-6">
          <div className="flex items-center gap-2 font-bold text-zinc-800">
            <span aria-hidden="true">{activeCountry.flag}</span>
            <span>{activeCountry.countryName}</span>
            <span aria-hidden="true" className="text-zinc-400">·</span>
            <span className="tabular-nums text-[#0B7A43]">
              {activeCurrency.currencyCode} ({activeCurrency.displaySymbol})
            </span>
          </div>
          <span className="font-semibold text-zinc-600">{activeLangMeta.nativeName}</span>
        </div>

        {/* Inline Edit Profile Form */}
        {editing && (
          <form
            onSubmit={handleSaveProfile}
            className="space-y-3.5 border-t border-emerald-100 bg-white p-5 text-start sm:px-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-zinc-950">{ps.personalInfo}</h3>
              {profile.photoDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateProfile({ ...profile, photoDataUrl: undefined });
                    notify(ps.profileSavedMsg);
                  }}
                  className="text-xs font-bold text-red-600 hover:underline"
                >
                  {ps.removePhoto}
                </button>
              )}
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                {error}
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-zinc-700">
                  {ps.nameFieldLabel}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-emerald-200 bg-[#FFF8F0]/40 px-3.5 text-sm font-semibold focus:border-[#0B7A43] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-zinc-700">
                  {ps.mobileFieldLabel}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+92 300 1234567"
                  className="tabular-nums min-h-[44px] w-full rounded-xl border border-emerald-200 bg-[#FFF8F0]/40 px-3.5 text-sm font-semibold focus:border-[#0B7A43] focus:bg-white focus:outline-none"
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
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="min-h-[44px] w-full rounded-xl border border-emerald-200 bg-[#FFF8F0]/40 px-3.5 text-sm focus:border-[#0B7A43] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[44px] rounded-xl border border-zinc-200 px-4 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
              >
                {strings.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#0B7A43] px-5 text-xs font-bold text-white shadow-xs hover:brightness-105"
              >
                {strings.save}
              </button>
            </div>
          </form>
        )}
      </section>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="flex w-full items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {!editing && error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700"
        >
          {error}
        </div>
      )}

      {/* Organized Profile Files Card */}
      {onOpenProfileFiles && (
        <section className="overflow-hidden rounded-[22px] border border-emerald-900/10 bg-white shadow-2xs">
          <MenuRow
            icon={FolderArchive}
            iconToneClass="bg-emerald-50 text-[#0B7A43]"
            title={ps.profileFilesTitle}
            subtitle={ps.profileFilesSub}
            trailingText={filesSummary ? `${filesSummary.totalRecords} items` : undefined}
            onClick={() => onOpenProfileFiles('all')}
          />
        </section>
      )}

      {/* Group 1: Account & Localization Settings */}
      <section className="space-y-2">
        <p className="px-1 text-[11px] font-extrabold tracking-widest text-zinc-500 uppercase">
          {ps.sectionAccount}
        </p>
        <div className="overflow-hidden divide-y divide-zinc-100 rounded-[22px] border border-emerald-900/10 bg-white shadow-2xs">
          <MenuRow
            icon={User}
            iconToneClass="bg-emerald-50 text-[#0B7A43]"
            title={ps.personalInfo}
            subtitle={ps.personalInfoSub}
            onClick={handleOpenEditor}
          />
          <MenuRow
            icon={Settings}
            iconToneClass="bg-emerald-50 text-[#0B7A43]"
            title={ps.accountSettings}
            subtitle={ps.accountSettingsSub}
            onClick={() => onOpenSimpleSettings()}
          />
          <MenuRow
            icon={Globe}
            iconToneClass="bg-emerald-50 text-[#0B7A43]"
            title={ps.chooseCountry}
            subtitle={ps.countryCurrency}
            trailingText={`${activeCountry.flag} ${activeCountry.countryName}`}
            onClick={() => onOpenSimpleSettings('country')}
          />
          <MenuRow
            icon={Coins}
            iconToneClass="bg-orange-50 text-[#F97316]"
            title={ps.currency}
            subtitle={activeCurrency.currencyName}
            trailingText={`${activeCurrency.currencyCode} (${activeCurrency.displaySymbol})`}
            onClick={() => onOpenSimpleSettings('currency')}
          />
          <MenuRow
            icon={Languages}
            iconToneClass="bg-blue-50 text-blue-700"
            title={ps.languageSettings}
            subtitle={activeLangMeta.englishName}
            trailingText={activeLangMeta.nativeName}
            onClick={() => onOpenSimpleSettings('language')}
          />
        </div>
      </section>

      {/* Group 2: Security, Notifications & Preferences */}
      <section className="space-y-2">
        <p className="px-1 text-[11px] font-extrabold tracking-widest text-zinc-500 uppercase">
          {ps.sectionPreferences}
        </p>
        <div className="overflow-hidden divide-y divide-zinc-100 rounded-[22px] border border-emerald-900/10 bg-white shadow-2xs">
          <MenuRow
            icon={Lock}
            iconToneClass="bg-emerald-50 text-[#0B7A43]"
            title={ps.securityPrivacy}
            subtitle={ps.securityPrivacySub}
            onClick={() => (onOpenSecurity ? onOpenSecurity() : onOpenSimpleSettings('preferences'))}
          />
          <MenuRow
            icon={Bell}
            iconToneClass="bg-orange-50 text-[#F97316]"
            title={ps.notifications}
            subtitle={
              reminders
                ? reminders.enabled
                  ? `${reminders.frequency} · ${reminders.time}`
                  : 'Off'
                : ps.notificationsSub
            }
            onClick={() =>
              onOpenReminders ? onOpenReminders() : onOpenSimpleSettings('notifications')
            }
          />
          <MenuRow
            icon={SlidersHorizontal}
            iconToneClass="bg-teal-50 text-teal-700"
            title={ps.appPreferences}
            subtitle={ps.appPreferencesSub}
            onClick={() => onOpenSimpleSettings('preferences')}
          />
        </div>
      </section>

      {/* Group 3: Support, Share & About */}
      <section className="space-y-2">
        <p className="px-1 text-[11px] font-extrabold tracking-widest text-zinc-500 uppercase">
          {ps.sectionSupport}
        </p>
        <div className="overflow-hidden divide-y divide-zinc-100 rounded-[22px] border border-emerald-900/10 bg-white shadow-2xs">
          <MenuRow
            icon={HelpCircle}
            iconToneClass="bg-emerald-50 text-[#0B7A43]"
            title={ps.helpSupport}
            subtitle={ps.helpSupportSub}
            onClick={() => (onOpenSupport ? onOpenSupport() : onOpenSimpleSettings())}
          />
          <MenuRow
            icon={Share2}
            iconToneClass="bg-orange-50 text-[#F97316]"
            title={ps.shareApp}
            subtitle={ps.shareAppSub}
            onClick={() => void handleShare()}
          />
          <MenuRow
            icon={Info}
            iconToneClass="bg-zinc-100 text-zinc-700"
            title={ps.aboutApp}
            subtitle={ps.aboutAppSub}
            onClick={() => setAboutOpen(true)}
          />
        </div>
      </section>

      {/* Sign Out / Switch Account Row (Preserves All User Records) */}
      {!isDemoMode && onSignOut && (
        <button
          type="button"
          onClick={onSignOut}
          className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-[22px] border border-orange-200 bg-white px-4 py-3 text-start shadow-2xs transition-colors hover:bg-[#FFF8F0] active:scale-[0.99] sm:px-5"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#F97316]">
              <LogOut className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-zinc-950">{ps.signOutTitle}</p>
              <p className="mt-0.5 truncate text-xs font-medium text-zinc-500">
                {ps.signOutSub}
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-[#F97316] rtl:rotate-180" />
        </button>
      )}

      {/* Delete Account & Local Data (Google Play Self-Service Account/Data Deletion Compliance) */}
      {!isDemoMode && onDeleteAccount && (
        <button
          type="button"
          onClick={() => setDeleteModalOpen(true)}
          className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-[22px] border border-red-200 bg-white px-4 py-3 text-start shadow-2xs transition-colors hover:bg-red-50/40 active:scale-[0.99] sm:px-5"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <Trash2 className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-red-700">{ps.deleteAccountTitle}</p>
              <p className="mt-0.5 truncate text-xs font-medium text-zinc-500">
                {ps.deleteAccountSub}
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-red-400 rtl:rotate-180" />
        </button>
      )}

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
                  notify(ps.deleteAccountDoneMsg);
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
        onOpenPrivacy={() => onOpenPrivacy?.()}
        strings={strings}
        ps={ps}
      />
    </div>
  );
};

/* ---------------- REMINDERS SCREEN ---------------- */
interface RemindersScreenProps {
  settings: ReminderSettings;
  onUpdate: (next: ReminderSettings) => void;
  onBack: () => void;
}

const FREQS: Array<{ key: ReminderFrequency; label: string }> = [
  { key: 'DAILY', label: 'Daily' },
  { key: 'WEEKLY', label: 'Weekly' },
  { key: 'MONTHLY', label: 'Monthly' },
];

export const RemindersScreen: React.FC<RemindersScreenProps> = ({
  settings,
  onUpdate,
  onBack,
}) => {
  const [notice, setNotice] = useState<string | null>(null);
  const [permState, setPermState] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const handleEnablePermission = async () => {
    const { requestNotificationPermission } = await import('../utils/reminderScheduler');
    const perm = await requestNotificationPermission();
    setPermState(perm);
    if (perm === 'granted') {
      setNotice(
        'Notifications enabled! Reminders alert inside the app and in supported browsers when running; force-stopped Android WebView sessions trigger on next open unless native local notifications are installed.'
      );
    } else if (perm === 'denied') {
      setNotice('Browser notifications are blocked in site settings. In-app reminders will still appear when you open Apna Hisab Plus.');
    }
  };

  const handleToggleEnabled = async () => {
    const next = { ...settings, enabled: !settings.enabled };
    onUpdate(next);
    if (next.enabled) {
      const { requestNotificationPermission, REMINDER_NOTIFICATION_BODY, REMINDER_NOTIFICATION_TITLE, syncReminderWithServiceWorker } =
        await import('../utils/reminderScheduler');
      const perm = await requestNotificationPermission();
      setPermState(perm);
      await syncReminderWithServiceWorker(next, REMINDER_NOTIFICATION_TITLE, REMINDER_NOTIFICATION_BODY);
      setNotice(`Reminder set: ${next.frequency} at ${next.time} (in-app & active browser background)`);
    } else {
      const { REMINDER_NOTIFICATION_BODY, REMINDER_NOTIFICATION_TITLE, syncReminderWithServiceWorker } =
        await import('../utils/reminderScheduler');
      await syncReminderWithServiceWorker(next, REMINDER_NOTIFICATION_TITLE, REMINDER_NOTIFICATION_BODY);
      setNotice('Reminders turned off.');
    }
  };

  const handleTest = async () => {
    const {
      REMINDER_NOTIFICATION_BODY,
      REMINDER_NOTIFICATION_TITLE,
      requestNotificationPermission,
      showLocalNotification,
    } = await import('../utils/reminderScheduler');
    const perm = await requestNotificationPermission();
    setPermState(perm);
    const sent = await showLocalNotification(
      REMINDER_NOTIFICATION_TITLE,
      REMINDER_NOTIFICATION_BODY,
      { ringAlarm: true, soundEnabled: true, tag: `apna-hisab-test-${Date.now()}` }
    );
    if (sent) {
      setNotice('Test reminder notification sent with sound & vibration!');
    } else {
      setNotice('In-app alarm sound & vibration played! Enable notifications in browser/device settings for system notification banners.');
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white text-zinc-800 shadow-xs hover:bg-orange-50"
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h2 className="text-lg font-extrabold text-zinc-950">Bachat Reminders</h2>
          <p className="text-xs text-zinc-500">Apni bachat ki yaad-dehani set karein</p>
        </div>
      </div>

      <div className="space-y-5 rounded-[20px] bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF3E0] text-[#F97316]">
              <Bell className="h-5 w-5" />
            </span>
            <span className="text-sm font-bold text-zinc-950">Enable Local Reminders</span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            onClick={() => void handleToggleEnabled()}
            className={`relative h-8 w-14 rounded-full transition-colors ${
              settings.enabled ? 'bg-[#F97316]' : 'bg-zinc-200'
            }`}
          >
            <span
              className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                settings.enabled ? 'translate-x-6' : ''
              }`}
            />
          </button>
        </div>

        {permState === 'default' && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5">
            <p className="text-xs font-semibold text-amber-900">
              Allow notifications for system notification banners while active or when opening the app.
            </p>
            <button
              type="button"
              onClick={() => void handleEnablePermission()}
              className="shrink-0 rounded-lg bg-[#0B7A43] px-3 py-1.5 text-xs font-bold text-white hover:brightness-105"
            >
              Allow
            </button>
          </div>
        )}

        {permState === 'denied' && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
            Notifications are blocked in your browser/device settings. In-app reminders will still appear when you open the app.
          </div>
        )}

        <div className="rounded-xl border border-zinc-200 bg-[#FFF8F0]/70 px-3.5 py-2.5 text-[11px] font-medium leading-relaxed text-zinc-600">
          Note: On Android &amp; web browsers, scheduled reminders ring automatically while Apna Hisab Plus is open and alert once per due period on next open if closed/force-stopped.
        </div>

        <div>
          <p className="mb-2 text-xs font-bold text-zinc-700">Frequency</p>
          <div className="grid grid-cols-3 gap-2.5">
            {FREQS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => {
                  const next = { ...settings, frequency: f.key };
                  onUpdate(next);
                  setNotice(`Reminder frequency updated: ${f.label} at ${next.time}`);
                }}
                className={`min-h-[44px] rounded-xl border text-xs font-bold transition-colors ${
                  settings.frequency === f.key
                    ? 'border-[#F97316] bg-[#FFF3E0] text-[#F97316]'
                    : 'border-zinc-200 bg-white text-zinc-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-zinc-700">Preferred Time</label>
          <input
            type="time"
            value={settings.time}
            onChange={(e) => {
              const next = { ...settings, time: e.target.value };
              onUpdate(next);
              setNotice(`Reminder time set to ${next.time}`);
            }}
            className="tabular-nums min-h-[44px] rounded-xl border border-zinc-200 px-3.5 text-sm font-semibold"
          />
        </div>

        {notice && (
          <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700">
            {notice}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleTest()}
          className="min-h-[46px] w-full rounded-xl bg-gradient-to-r from-[#FF8C42] to-[#F97316] text-sm font-bold text-white shadow-sm hover:brightness-105"
        >
          Send Test Reminder
        </button>
      </div>
    </div>
  );
};
