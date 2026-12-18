import React, { useEffect, useRef } from 'react';
import {
  Award,
  BarChart3,
  CheckSquare,
  ChevronRight,
  FileText,
  Grid2X2,
  Headphones,
  Info,
  Lock,
  Settings,
  TrendingUp,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { ApnaLogo } from './ApnaLogo';
import { AppStrings, SUPPORTED_LANGUAGES } from '../i18n/appStrings';
import { LanguageCode, UserProfile } from '../types/apna';
import { getInitials, maskPhoneNumber } from '../utils/crypto';
import { validateProfilePhotoFile } from '../utils/profileFilesHelper';

interface ProfileDrawerProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  lang: LanguageCode;
  strings: AppStrings;
  onChangeLanguage: (lang: LanguageCode) => void;
  onUploadPhoto: (dataUrl: string) => void;
  onNavigate: (
    target:
      | 'edit_profile'
      | 'account'
      | 'privacy_policy'
      | 'approvals'
      | 'savings_map'
      | 'insights'
      | 'my_earnings'
      | 'security'
      | 'settings'
      | 'more_info'
      | 'support'
      | 'rewards'
  ) => void;
}

export const ProfileDrawer: React.FC<ProfileDrawerProps> = ({
  open,
  onClose,
  profile,
  lang,
  strings,
  onChangeLanguage,
  onUploadPhoto,
  onNavigate,
}) => {
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [photoError, setPhotoError] = React.useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const initials = getInitials(profile.name);
  const maskedPhone = maskPhoneNumber(profile.phone);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validateProfilePhotoFile(file);
    if (!validation.ok) {
      setPhotoError(validation.error);
      e.target.value = '';
      return;
    }
    setPhotoError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const menuItems: Array<{
    id:
      | 'approvals'
      | 'savings_map'
      | 'insights'
      | 'my_earnings'
      | 'security'
      | 'settings'
      | 'more_info'
      | 'support'
      | 'rewards';
    label: string;
    icon: typeof CheckSquare;
  }> = [
    { id: 'approvals', label: strings.drawerApprovals, icon: CheckSquare },
    { id: 'savings_map', label: strings.drawerSavingsMap, icon: Grid2X2 },
    { id: 'insights', label: strings.navInsights, icon: BarChart3 },
    { id: 'my_earnings', label: strings.drawerMyEarnings, icon: TrendingUp },
    { id: 'security', label: strings.drawerSecurityPrefs, icon: Lock },
    { id: 'settings', label: strings.drawerMore, icon: Settings },
    { id: 'more_info', label: strings.drawerMoreInfo, icon: Info },
    { id: 'support', label: strings.drawerCustomerSupport, icon: Headphones },
    { id: 'rewards', label: strings.drawerRewards, icon: Award },
  ];

  const handleAction = (
    target:
      | 'edit_profile'
      | 'account'
      | 'privacy_policy'
      | 'approvals'
      | 'savings_map'
      | 'insights'
      | 'my_earnings'
      | 'security'
      | 'settings'
      | 'more_info'
      | 'support'
      | 'rewards'
  ) => {
    onClose();
    onNavigate(target);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Profile Navigation Drawer"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[340px] flex-col bg-white shadow-2xl overflow-hidden"
      >
        {/* Green Gradient Header */}
        <div className="bg-gradient-to-br from-[#0B7A43] via-[#0D874B] to-[#086236] p-5 text-white">
          <div className="mb-3 flex items-center justify-between border-b border-white/15 pb-3">
            <ApnaLogo variant="inline" tone="light" iconSizeClass="h-9 w-9" />
            <button
              type="button"
              onClick={onClose}
              aria-label={strings.close}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>

          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              title="Upload Photo"
              className="relative flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/80 bg-emerald-900/50 text-base font-extrabold text-white shadow-sm"
            >
              {profile.photoDataUrl ? (
                <img
                  src={profile.photoDataUrl}
                  alt={profile.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{initials}</span>
              )}
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoSelect}
              className="hidden"
            />

            <div className="min-w-0">
              <h2 className="truncate text-base font-extrabold tracking-wide">
                {profile.name}
              </h2>
              <p dir="ltr" className="tabular-nums mt-0.5 text-xs font-medium text-emerald-100 w-fit">
                {maskedPhone}
              </p>
            </div>
          </div>

          {/* 3 Header Action Buttons */}
          <div className="mt-4 grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => handleAction('edit_profile')}
              className="flex min-h-[40px] items-center justify-between rounded-xl bg-white/15 px-3.5 text-xs font-bold text-white transition-colors hover:bg-white/25"
            >
              <span className="flex items-center gap-2">
                <UserCheck className="h-4 w-4" />
                <span>{strings.drawerEditProfile}</span>
              </span>
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleAction('account')}
                className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-white text-emerald-900 px-2.5 text-xs font-bold shadow-xs hover:bg-emerald-50"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span className="truncate">{strings.drawerMyAccount}</span>
              </button>

              <button
                type="button"
                onClick={() => handleAction('privacy_policy')}
                className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-emerald-950/35 px-2.5 text-xs font-bold text-white hover:bg-emerald-950/50"
              >
                <FileText className="h-3.5 w-3.5" />
                <span className="truncate">{strings.drawerViewPrivacy}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Menu List */}
        {photoError && (
          <div className="mx-3 mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-bold text-red-700">
            {photoError}
          </div>
        )}
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 px-2 py-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleAction(item.id)}
                className="flex min-h-[48px] w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-start transition-colors hover:bg-[#FFF8F0]"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-bold text-zinc-900">{item.label}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-zinc-400 rtl:rotate-180" />
              </button>
            );
          })}
        </div>

        {/* Bottom 10-Language Selector */}
        <div className="border-t border-zinc-100 bg-[#FFF8F0] p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-zinc-700 shrink-0">
              {strings.drawerLanguageLabel}
            </span>
            <select
              aria-label={strings.drawerLanguageLabel}
              value={lang}
              onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
              className="min-h-[38px] max-w-[190px] flex-1 rounded-xl border border-emerald-200 bg-white px-2.5 text-xs font-bold text-emerald-900 focus:border-[#0B7A43] focus:outline-none"
            >
              {SUPPORTED_LANGUAGES.map((meta) => (
                <option key={meta.code} value={meta.code}>
                  {meta.nativeName} ({meta.englishName})
                </option>
              ))}
            </select>
          </div>
        </div>
      </aside>
    </div>
  );
};
