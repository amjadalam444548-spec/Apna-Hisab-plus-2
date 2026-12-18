import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Lock,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AmountInput } from '../components/FormattedInputs';
import { AppStrings } from '../i18n/appStrings';
import { createId } from '../store/storage';
import { SavingsMap, SavingsMapBox, SecuritySettings } from '../types/apna';
import { getTodayIso } from '../utils/calculations';
import {
  formatCurrency,
  getCurrencyPrefix,
  withActiveCurrencyLabel,
} from '../utils/currency';
import {
  generateSalt,
  hashSecret,
  needsHashUpgrade,
  playSaveConfirmationSound,
  verifySecret,
} from '../utils/crypto';
import {
  formatCooldownDuration,
  getPinThrottleStatus,
  PinThrottleStatus,
  recordFailedPinAttempt,
  resetPinThrottle,
} from '../utils/pinThrottle';
import {
  AMOUNT_LIMIT_EXCEEDED_ERROR,
  formatAmountWithCommas,
  isWithinFinancialLimit,
  normalizeDigits,
  parseAmountInput,
} from '../utils/numberAndDate';
import {
  addDaysIso,
  generateSavingsMapBoxes,
  getRemainingDaysFromIso,
} from '../utils/savingsMapGenerator';

interface SavingsMapScreenProps {
  maps: SavingsMap[];
  initialMapId?: string;
  soundEnabled: boolean;
  security: SecuritySettings;
  strings: AppStrings;
  onSaveMaps: (next: SavingsMap[]) => void;
  onUpgradeSecurity?: (next: SecuritySettings) => boolean | void;
  onBack: () => void;
}

export const SavingsMapScreen: React.FC<SavingsMapScreenProps> = ({
  maps,
  initialMapId,
  soundEnabled,
  security,
  strings,
  onSaveMaps,
  onUpgradeSecurity,
  onBack,
}) => {
  const [selectedMapId, setSelectedMapId] = useState<string>(
    initialMapId && maps.some((m) => m.id === initialMapId) ? initialMapId : maps[0]?.id ?? ''
  );
  const [creating, setCreating] = useState(maps.length === 0);
  const [title, setTitle] = useState('');
  const [targetStr, setTargetStr] = useState('400,000');
  const [durationStr, setDurationStr] = useState('100');
  const [formError, setFormError] = useState<string | null>(null);

  const [congratsAmount, setCongratsAmount] = useState<number | null>(null);
  const [justTickedBoxId, setJustTickedBoxId] = useState<string | null>(null);

  // Authorised reversal state
  const [reversalMode, setReversalMode] = useState(false);
  const [pinPromptOpen, setPinPromptOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [throttleStatus, setThrottleStatus] = useState<PinThrottleStatus>(() =>
    getPinThrottleStatus()
  );
  const [pendingReverseBox, setPendingReverseBox] = useState<SavingsMapBox | null>(null);
  const [pendingDeleteMapId, setPendingDeleteMapId] = useState<string | null>(null);

  useEffect(() => {
    if (!congratsAmount) return;
    const t = window.setTimeout(() => setCongratsAmount(null), 2600);
    return () => window.clearTimeout(t);
  }, [congratsAmount]);

  useEffect(() => {
    if (!pinPromptOpen || throttleStatus.allowed) return;
    const timer = window.setInterval(() => {
      setThrottleStatus(getPinThrottleStatus());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pinPromptOpen, throttleStatus.allowed]);

  const activeMap = useMemo(
    () => maps.find((m) => m.id === selectedMapId) ?? maps[0],
    [maps, selectedMapId]
  );

  const stats = useMemo(() => {
    if (!activeMap) {
      return { totalJama: 0, baqi: 0, dinBaqi: 0, completedCount: 0 };
    }
    const totalJama = activeMap.boxes
      .filter((b) => b.completed)
      .reduce((sum, b) => sum + b.amount, 0);
    const baqi = Math.max(0, activeMap.targetAmount - totalJama);
    const dinBaqi = getRemainingDaysFromIso(activeMap.endDate, getTodayIso());
    const completedCount = activeMap.boxes.filter((b) => b.completed).length;
    return { totalJama, baqi, dinBaqi, completedCount };
  }, [activeMap]);

  const handleCreateMap = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanTitle = title.trim() || 'Mera Saving Map';
    const parsedTarget = parseAmountInput(targetStr);
    const parsedDuration = parseAmountInput(durationStr);

    if (parsedTarget === null || parsedTarget < 50) {
      setFormError(strings.invalidAmountError);
      return;
    }
    if (!isWithinFinancialLimit(parsedTarget)) {
      setFormError(AMOUNT_LIMIT_EXCEEDED_ERROR);
      return;
    }
    const targetAmount = Math.round(parsedTarget);
    const durationDays = parsedDuration !== null ? Math.round(parsedDuration) : 0;

    if (!Number.isFinite(durationDays) || durationDays < 1) {
      setFormError('Duration must be at least 1 day.');
      return;
    }

    const boxes = generateSavingsMapBoxes(targetAmount, durationDays);
    const today = getTodayIso();
    const newMap: SavingsMap = {
      id: createId('map'),
      title: cleanTitle,
      targetAmount,
      durationDays,
      startDate: today,
      endDate: addDaysIso(today, durationDays),
      boxes,
      createdAt: Date.now(),
    };

    const nextMaps = [newMap, ...maps];
    onSaveMaps(nextMaps);
    setSelectedMapId(newMap.id);
    setCreating(false);
    setTitle('');
    setReversalMode(false);
  };

  const handleTapBox = (box: SavingsMapBox) => {
    if (!activeMap) return;

    if (!box.completed) {
      const updatedBoxes = activeMap.boxes.map((b) =>
        b.id === box.id ? { ...b, completed: true, completedAt: Date.now() } : b
      );
      const nextMaps = maps.map((m) =>
        m.id === activeMap.id ? { ...m, boxes: updatedBoxes } : m
      );
      onSaveMaps(nextMaps);
      setJustTickedBoxId(box.id);
      setCongratsAmount(box.amount);
      if (soundEnabled) playSaveConfirmationSound();
      window.setTimeout(() => setJustTickedBoxId(null), 900);
      return;
    }

    if (reversalMode) {
      setPendingReverseBox(box);
    }
  };

  const handleToggleReversalMode = () => {
    if (reversalMode) {
      setReversalMode(false);
      return;
    }
    if (security.pinEnabled && security.pinHash) {
      setPinInput('');
      setPinError(null);
      setThrottleStatus(getPinThrottleStatus());
      setPinPromptOpen(true);
    } else {
      setReversalMode(true);
    }
  };

  const handleVerifyReversalPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    const currentStatus = getPinThrottleStatus();
    setThrottleStatus(currentStatus);
    if (!currentStatus.allowed) {
      setPinError(
        `Too many incorrect PIN attempts. Try again in ${formatCooldownDuration(
          currentStatus.remainingMs
        )}.`
      );
      return;
    }

    if (!/^\d{4}$/.test(pinInput)) {
      setPinError(strings.pinMustBe4Digits);
      return;
    }

    const ok = await verifySecret(pinInput, security.pinSalt, security.pinHash);
    if (!ok) {
      const nextStatus = recordFailedPinAttempt();
      setThrottleStatus(nextStatus);
      setPinInput('');
      if (!nextStatus.allowed) {
        setPinError(
          `Too many incorrect PIN attempts. Locked for ${formatCooldownDuration(
            nextStatus.remainingMs
          )}.`
        );
      } else {
        setPinError(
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
        const nextHash = await hashSecret(pinInput, nextSalt);
        onUpgradeSecurity({
          ...security,
          pinSalt: nextSalt,
          pinHash: nextHash,
        });
      } catch {
        // Non-blocking upgrade
      }
    }

    setPinInput('');
    setPinPromptOpen(false);
    setReversalMode(true);
  };

  const confirmReverseBox = () => {
    if (!activeMap || !pendingReverseBox) return;
    const updatedBoxes = activeMap.boxes.map((b) =>
      b.id === pendingReverseBox.id ? { ...b, completed: false, completedAt: undefined } : b
    );
    onSaveMaps(
      maps.map((m) => (m.id === activeMap.id ? { ...m, boxes: updatedBoxes } : m))
    );
    setPendingReverseBox(null);
  };

  const confirmDeleteMap = () => {
    if (!pendingDeleteMapId) return;
    const next = maps.filter((m) => m.id !== pendingDeleteMapId);
    onSaveMaps(next);
    setPendingDeleteMapId(null);
    setSelectedMapId(next[0]?.id ?? '');
    if (next.length === 0) setCreating(true);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
            <h2 className="text-lg font-extrabold text-zinc-950">{strings.savingsMapTitle}</h2>
            <p className="text-xs text-zinc-500">{strings.savingsMapSub}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCreating(!creating)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-gradient-to-r from-[#0B7A43] to-[#0E8F4E] px-4 text-xs font-bold text-white shadow-xs hover:brightness-105"
        >
          <Plus className="h-4 w-4" />
          <span>{creating ? strings.cancel : strings.newMapBtn}</span>
        </button>
      </div>

      {/* Create New Flexible Savings Map Form */}
      {creating && (
        <form
          onSubmit={handleCreateMap}
          className="space-y-4 rounded-[20px] border border-emerald-100 bg-white p-5 shadow-sm"
        >
          <h3 className="text-base font-extrabold text-zinc-950">{strings.newMapBtn}</h3>
          {formError && (
            <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-zinc-700">
              {strings.mapTitleLabel}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Hajj / Ghar Ki Bachat"
              className="min-h-[46px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/50 px-3.5 text-sm font-semibold text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-zinc-700">
                {withActiveCurrencyLabel(strings.mapTargetLabel)}
              </label>
              <AmountInput
                value={targetStr}
                onChange={setTargetStr}
                placeholder="400,000"
                className="min-h-[46px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/50 px-3.5 text-sm font-extrabold text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[50000, 100000, 400000, 1000000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setTargetStr(formatAmountWithCommas(amt))}
                    className="rounded-lg border border-orange-200 bg-[#FFF8F0] px-2.5 py-1 text-[11px] font-bold text-[#F97316]"
                  >
                    {formatCurrency(amt)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-zinc-700">
                {strings.mapDurationLabel}
              </label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={durationStr}
                onChange={(e) =>
                  setDurationStr(normalizeDigits(e.target.value).replace(/\D/g, ''))
                }
                className="tabular-nums min-h-[46px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/50 px-3.5 text-sm font-extrabold text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
              />
              <div className="mt-2 flex gap-2">
                {[100, 180, 365].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setDurationStr(String(days))}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                  >
                    {days === 365 ? '1 Year (365)' : `${days} Days`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-gradient-to-r from-[#FF8C42] to-[#F97316] text-sm font-bold text-white shadow-sm hover:brightness-105"
          >
            {strings.generateMapBtn}
          </button>
        </form>
      )}

      {/* Goal Selector Tabs if multiple maps exist */}
      {maps.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {maps.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedMapId(m.id);
                setReversalMode(false);
              }}
              className={`min-h-[40px] shrink-0 rounded-full px-4 text-xs font-bold transition-colors ${
                activeMap?.id === m.id
                  ? 'bg-[#0B7A43] text-white shadow-xs'
                  : 'border border-orange-100 bg-white text-zinc-700 hover:bg-orange-50'
              }`}
            >
              {m.title} (<span dir="ltr">{formatCurrency(m.targetAmount)}</span>)
            </button>
          ))}
        </div>
      )}

      {!activeMap ? (
        <div className="rounded-[20px] bg-white p-8 text-center text-sm text-zinc-500 shadow-sm">
          {strings.noMapsYet}
        </div>
      ) : (
        <>
          {/* Permanent Top Figures: Total Collection, Remaining Amount, Remaining Days, Target Amount (NEVER truncated) */}
          <section className="sticky top-2 z-20 rounded-[20px] border border-emerald-100 bg-white/95 p-3.5 shadow-md backdrop-blur-md sm:p-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-extrabold text-zinc-950">
                  {activeMap.title}
                </h3>
                <p className="text-[11px] text-zinc-500">
                  <span dir="ltr" className="tabular-nums font-semibold">
                    {stats.completedCount} / {activeMap.boxes.length}
                  </span>{' '}
                  boxes
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingDeleteMapId(activeMap.id)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-red-600 hover:bg-red-50"
                aria-label={strings.deleteLabel}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
              <div className="rounded-2xl bg-[#E8F5E9] p-2.5 sm:p-3">
                <p className="text-[10px] font-semibold text-emerald-800 sm:text-[11px]">
                  {strings.totalJama}
                </p>
                <p
                  dir="ltr"
                  className="tabular-nums mt-0.5 text-[13px] font-extrabold text-emerald-950 sm:text-base break-words"
                >
                  {formatCurrency(stats.totalJama)}
                </p>
              </div>

              <div className="rounded-2xl bg-[#FFF3E0] p-2.5 sm:p-3">
                <p className="text-[10px] font-semibold text-orange-800 sm:text-[11px]">
                  {strings.baqi}
                </p>
                <p
                  dir="ltr"
                  className="tabular-nums mt-0.5 text-[13px] font-extrabold text-zinc-950 sm:text-base break-words"
                >
                  {formatCurrency(stats.baqi)}
                </p>
              </div>

              <div className="rounded-2xl bg-[#E3F2FD] p-2.5 sm:p-3">
                <p className="text-[10px] font-semibold text-blue-800 sm:text-[11px]">
                  {strings.dinBaqi}
                </p>
                <p
                  dir="ltr"
                  className="tabular-nums mt-0.5 text-[13px] font-extrabold text-zinc-950 sm:text-base"
                >
                  {stats.dinBaqi}
                </p>
              </div>

              <div className="rounded-2xl bg-zinc-100 p-2.5 sm:p-3">
                <p className="text-[10px] font-semibold text-zinc-600 sm:text-[11px]">
                  {strings.targetAmountShort}
                </p>
                <p
                  dir="ltr"
                  className="tabular-nums mt-0.5 text-[13px] font-extrabold text-zinc-950 sm:text-base break-words"
                >
                  {formatCurrency(activeMap.targetAmount)}
                </p>
              </div>
            </div>
          </section>

          {/* Controls: Tap Hint + Authorised Correction */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="text-xs font-medium text-zinc-600">
              {reversalMode
                ? 'Authorised Reversal Active: Tap any GREEN box to unlock/reverse.'
                : `${strings.tapBoxHint} (${strings.lockedBoxNote})`}
            </p>
            <button
              type="button"
              onClick={handleToggleReversalMode}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors ${
                reversalMode
                  ? 'border-amber-500 bg-amber-50 text-amber-800'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{reversalMode ? strings.cancelReverseBtn : strings.reverseBoxBtn}</span>
            </button>
          </div>

          {/* Compact EasyPaisa-style Savings Grid (6 boxes per row, light and neat) */}
          <section className="rounded-[20px] bg-white p-3 shadow-sm sm:p-4">
            <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
              {activeMap.boxes.map((box) => {
                const isJustTicked = justTickedBoxId === box.id;
                return (
                  <button
                    key={box.id}
                    type="button"
                    onClick={() => handleTapBox(box)}
                    disabled={box.completed && !reversalMode}
                    className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-1 py-1 transition-all ${
                      box.completed
                        ? reversalMode
                          ? 'border-amber-400 bg-emerald-600 text-white shadow-2xs hover:brightness-95'
                          : 'cursor-default border-emerald-700 bg-emerald-600 text-white shadow-2xs'
                        : 'border-orange-200/70 bg-[#FFF8F0]/75 text-zinc-900 hover:border-[#F97316] hover:bg-[#FFF3E0] active:scale-95'
                    }`}
                  >
                    {box.completed ? (
                      <>
                        <div
                          className={`flex h-4.5 w-4.5 items-center justify-center rounded-full bg-white text-emerald-700 shadow-2xs transition-transform ${
                            isJustTicked ? 'scale-125' : 'scale-100'
                          }`}
                        >
                          <Check className="h-3 w-3 stroke-[3]" />
                        </div>
                        <span dir="ltr" className="break-all text-center tabular-nums mt-0.5 text-[9px] font-bold leading-none sm:text-[10px]">
                          {box.amount.toLocaleString('en-US')}
                        </span>
                        {!reversalMode && (
                          <Lock className="absolute right-1 top-1 h-2.5 w-2.5 text-emerald-100" />
                        )}
                      </>
                    ) : (
                      <>
                        <span className="text-[8px] font-medium leading-none text-zinc-400">
                          {getCurrencyPrefix()}
                        </span>
                        <span dir="ltr" className="break-all text-center tabular-nums mt-0.5 text-[10px] font-bold leading-none text-zinc-800 sm:text-[11px]">
                          {box.amount.toLocaleString('en-US')}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Celebratory Urdu Popup */}
      {congratsAmount !== null && (
        <div
          className="fixed inset-x-0 top-6 z-50 mx-auto flex w-fit max-w-[92vw] items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-700 px-5 py-3.5 text-white shadow-2xl"
          role="status"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-emerald-700">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-sm font-extrabold" dir="rtl">
            {strings.congratsPopup(congratsAmount)}
          </span>
        </div>
      )}

      {/* PIN Verification Modal for Authorised Reversal */}
      {pinPromptOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setPinPromptOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleVerifyReversalPin}
            className="w-full max-w-sm space-y-4 rounded-[20px] bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-extrabold text-zinc-950">Authorised Reversal PIN</h3>
            <p className="text-xs text-zinc-500">
              Enter your 4-digit security PIN to authorise reversing a completed box.
            </p>
            {!throttleStatus.allowed && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
                Too many failed PIN attempts. Try again in{' '}
                <span dir="ltr" className="tabular-nums">
                  {formatCooldownDuration(throttleStatus.remainingMs)}
                </span>
                .
              </div>
            )}
            {pinError && throttleStatus.allowed && (
              <div className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {pinError}
              </div>
            )}
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              disabled={!throttleStatus.allowed}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              className="tabular-nums min-h-[48px] w-full rounded-xl border border-zinc-200 text-center text-xl font-extrabold tracking-[0.5em] disabled:opacity-50"
              autoFocus={throttleStatus.allowed}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPinPromptOpen(false)}
                className="min-h-[44px] rounded-xl border border-zinc-200 px-4 text-xs font-bold"
              >
                {strings.cancel}
              </button>
              <button
                type="submit"
                disabled={!throttleStatus.allowed}
                className="min-h-[44px] rounded-xl bg-emerald-700 px-5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {throttleStatus.allowed
                  ? 'Authorise'
                  : `Locked (${formatCooldownDuration(throttleStatus.remainingMs)})`}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingReverseBox)}
        title={strings.reverseConfirmTitle}
        message={`${strings.reverseConfirmMsg} (${pendingReverseBox ? formatCurrency(pendingReverseBox.amount) : ''})`}
        confirmLabel="Reverse"
        cancelLabel={strings.cancel}
        onConfirm={confirmReverseBox}
        onCancel={() => setPendingReverseBox(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteMapId)}
        title="Delete Savings Map?"
        message="Delete this Flexible Savings Map? This cannot be undone."
        confirmLabel={strings.deleteLabel}
        cancelLabel={strings.cancel}
        onConfirm={confirmDeleteMap}
        onCancel={() => setPendingDeleteMapId(null)}
      />
    </div>
  );
};
