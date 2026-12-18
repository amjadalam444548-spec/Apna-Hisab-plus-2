import React, { useEffect, useState } from 'react';
import { Fingerprint } from 'lucide-react';
import { ApnaLogo } from './ApnaLogo';
import { AppStrings } from '../i18n/appStrings';
import { SecuritySettings } from '../types/apna';
import {
  generateSalt,
  hashSecret,
  needsHashUpgrade,
  verifyLocalBiometricDetailed,
  verifySecret,
} from '../utils/crypto';
import {
  formatCooldownDuration,
  getPinThrottleStatus,
  PinThrottleStatus,
  recordFailedPinAttempt,
  resetPinThrottle,
} from '../utils/pinThrottle';

/* ---------------- MODULE 4B: FIRST-TIME WELCOME POPUP ---------------- */
interface FirstTimeWelcomeModalProps {
  open: boolean;
  strings: AppStrings;
  onAgree: () => void;
  onViewPrivacyPolicy: () => void;
}

export const FirstTimeWelcomeModal: React.FC<FirstTimeWelcomeModalProps> = ({
  open,
  strings,
  onAgree,
  onViewPrivacyPolicy,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/25 p-3 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-[24px] border border-emerald-100 bg-white p-5 shadow-2xl">
        <div className="flex justify-center">
          <ApnaLogo variant="stacked" tone="dark" iconSizeClass="h-10 w-10" />
        </div>

        <h2 className="mt-3 text-center text-base font-extrabold text-zinc-950 leading-relaxed" dir="rtl">
          {strings.welcomePopupText}
        </h2>

        <p className="mt-1.5 text-center text-xs text-zinc-500">
          {strings.privacyPolicyEnglish}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onAgree}
            className="min-h-[48px] w-full rounded-xl bg-gradient-to-r from-[#0B7A43] to-[#0E8F4E] px-5 text-sm font-bold text-white shadow-sm hover:brightness-105"
          >
            {strings.iAgree}
          </button>
          <button
            type="button"
            onClick={onViewPrivacyPolicy}
            className="min-h-[46px] w-full rounded-xl border border-orange-200 bg-[#FFF8F0] px-5 text-sm font-bold text-[#F97316] hover:bg-orange-50"
          >
            {strings.viewPrivacyPolicy}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ---------------- MODULE 4D: PIN + BIOMETRIC LOCK GATE ---------------- */
interface SecurityLockOverlayProps {
  security: SecuritySettings;
  strings: AppStrings;
  onUnlocked: () => void;
  onUpgradeSecurity?: (next: SecuritySettings) => boolean | void;
}

export const SecurityLockOverlay: React.FC<SecurityLockOverlayProps> = ({
  security,
  strings,
  onUnlocked,
  onUpgradeSecurity,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [throttleStatus, setThrottleStatus] = useState<PinThrottleStatus>(() =>
    getPinThrottleStatus()
  );

  useEffect(() => {
    if (throttleStatus.allowed) return;
    const timer = window.setInterval(() => {
      setThrottleStatus(getPinThrottleStatus());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [throttleStatus.allowed]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const currentStatus = getPinThrottleStatus();
    setThrottleStatus(currentStatus);
    if (!currentStatus.allowed) {
      setError(
        `Too many incorrect PIN attempts. Please wait ${formatCooldownDuration(
          currentStatus.remainingMs
        )} before trying again.`
      );
      return;
    }

    if (!/^\d{4}$/.test(pin)) {
      setError(strings.pinMustBe4Digits);
      return;
    }
    const ok = await verifySecret(pin, security.pinSalt, security.pinHash);
    if (!ok) {
      const nextStatus = recordFailedPinAttempt();
      setThrottleStatus(nextStatus);
      setPin('');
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

    if (onUpgradeSecurity && needsHashUpgrade(security.pinHash)) {
      try {
        const nextSalt = generateSalt();
        const nextHash = await hashSecret(pin, nextSalt);
        onUpgradeSecurity({
          ...security,
          pinSalt: nextSalt,
          pinHash: nextHash,
        });
      } catch {
        // Non-blocking upgrade
      }
    }
    onUnlocked();
  };

  const handleBiometric = async () => {
    setError(null);
    const result = await verifyLocalBiometricDetailed(security);
    if (result.verified) {
      resetPinThrottle();
      setThrottleStatus(getPinThrottleStatus());
      onUnlocked();
    } else {
      setError(
        result.reason ||
          'Biometric verification unavailable or cancelled. Please enter your 4-digit PIN.'
      );
    }
  };

  const cooldownActive = !throttleStatus.allowed;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#FFF8F0] p-4">
      <div className="w-full max-w-sm rounded-[24px] border border-emerald-100 bg-white p-6 text-center shadow-xl">
        <div className="flex justify-center">
          <ApnaLogo variant="stacked" tone="dark" iconSizeClass="h-12 w-12" />
        </div>

        <h1 className="mt-4 text-lg font-extrabold text-zinc-950">{strings.enterPinTitle}</h1>
        <p className="mt-1 text-xs text-zinc-500">{strings.enterPinSub}</p>

        {cooldownActive && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
            Too many failed PIN attempts. Try again in{' '}
            <span dir="ltr" className="tabular-nums">
              {formatCooldownDuration(throttleStatus.remainingMs)}
            </span>
            .
          </div>
        )}

        {error && !cooldownActive && (
          <div className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            disabled={cooldownActive}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="••••"
            className="tabular-nums min-h-[54px] w-full rounded-2xl border border-zinc-200 bg-[#FFF8F0]/50 px-4 text-center text-2xl font-extrabold tracking-[0.6em] text-zinc-950 focus:border-[#F97316] focus:outline-none disabled:opacity-50"
            autoFocus={!cooldownActive}
          />

          <button
            type="submit"
            disabled={cooldownActive}
            className="min-h-[50px] w-full rounded-xl bg-gradient-to-r from-[#FF8C42] to-[#F97316] text-sm font-bold text-white shadow-sm hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cooldownActive
              ? `Locked (${formatCooldownDuration(throttleStatus.remainingMs)})`
              : 'Unlock'}
          </button>
        </form>

        {security.biometricEnabled && (
          <button
            type="button"
            onClick={handleBiometric}
            className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
          >
            <Fingerprint className="h-4 w-4" />
            <span>{strings.unlockWithBiometric}</span>
          </button>
        )}
      </div>
    </div>
  );
};
