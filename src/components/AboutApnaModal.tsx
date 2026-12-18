import React, { useEffect } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { ApnaLogo } from './ApnaLogo';
import { ProfileSettingsLocaleStrings } from '../i18n/profileSettingsStrings';
import { AppStrings } from '../i18n/appStrings';

interface AboutApnaModalProps {
  open: boolean;
  onClose: () => void;
  onOpenPrivacy: () => void;
  strings: AppStrings;
  ps: ProfileSettingsLocaleStrings;
}

export const AboutApnaModal: React.FC<AboutApnaModalProps> = ({
  open,
  onClose,
  onOpenPrivacy,
  strings,
  ps,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={ps.aboutApp}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-[24px] border border-emerald-900/10 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between bg-gradient-to-r from-[#0B7A43] to-[#086236] px-5 py-4 text-white">
          <ApnaLogo variant="inline" tone="light" iconSizeClass="h-9 w-9" showSubtitles={false} />
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.close}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <h3 className="text-lg font-extrabold text-zinc-950">{ps.aboutApp}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{ps.aboutDescription}</p>
          </div>

          <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200/80 bg-[#FFF8F0]/50">
            <div className="flex items-center justify-between px-4 py-3 text-xs">
              <span className="font-semibold text-zinc-500">{ps.versionLabel}</span>
              <span dir="ltr" className="tabular-nums font-extrabold text-zinc-900">
                1.2.0
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3 text-xs">
              <span className="font-semibold text-zinc-500">{ps.packageLabel}</span>
              <span dir="ltr" className="font-bold text-zinc-900">
                com.apnahisabplus.app
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-zinc-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0B7A43]" />
            <span>{strings.privacyPolicyEnglish}</span>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPrivacy();
              }}
              className="min-h-[44px] flex-1 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 text-xs font-bold text-[#0B7A43] hover:bg-emerald-100"
            >
              {strings.viewPrivacyPolicy}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl bg-[#0B7A43] px-5 text-xs font-bold text-white hover:brightness-105"
            >
              {strings.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
