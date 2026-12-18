import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Minus,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { ApnaBottomBrandingFooter } from '../components/ApnaBottomBrandingFooter';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AmountInput, DateDdmmyyyyInput } from '../components/FormattedInputs';
import { GoalCategoryIcon, getGoalThemeStyle } from '../components/GoalVisuals';
import { AppStrings } from '../i18n/appStrings';
import {
  GoalStatus,
  GoalWithProgress,
  SavingsEntry,
  SavingsEntryKind,
} from '../types/apna';
import {
  addMonthsIso,
  formatDisplayDate,
  formatDisplayDateTime,
  formatGoalProgressPercent,
  getTodayIso,
} from '../utils/calculations';
import { formatCurrency, withActiveCurrencyLabel } from '../utils/currency';
import {
  AMOUNT_LIMIT_EXCEEDED_ERROR,
  ddmmyyyyToIso,
  formatAmountWithCommas,
  isoToDdmmyyyy,
  isWithinFinancialLimit,
  MAX_FINANCIAL_LIMIT,
  parseAmountInput,
  TOTAL_LIMIT_EXCEEDED_ERROR,
} from '../utils/numberAndDate';

export type ActionResult = { ok: true } | { ok: false; error: string };

/* ---------------- GOAL DETAIL PAGE ---------------- */
interface GoalDetailScreenProps {
  goal: GoalWithProgress | undefined;
  entries: SavingsEntry[];
  strings: AppStrings;
  savingMoneyAvailable?: number;
  onUpdateTarget: (goalId: string, targetAmount: number, targetDate: string) => void;
  onUpdateGoalDetails?: (payload: {
    goalId: string;
    name?: string;
    targetAmount?: number;
    targetDate?: string;
    status?: GoalStatus;
  }) => ActionResult | void;
  onAddAmount: (
    goalId: string,
    amount: number,
    date: string,
    notes: string,
    kind?: SavingsEntryKind,
    allocateFromGoalId?: string
  ) => ActionResult | void;
  onUpdateEntry: (
    entryId: string,
    amount: number,
    date: string,
    notes: string
  ) => ActionResult | void;
  onDeleteEntry: (entryId: string) => ActionResult | void;
  onDeleteGoal: (goalId: string) => void;
  onBack: () => void;
}

export const GoalDetailScreen: React.FC<GoalDetailScreenProps> = ({
  goal,
  entries,
  strings,
  savingMoneyAvailable = 0,
  onUpdateTarget,
  onUpdateGoalDetails,
  onAddAmount,
  onUpdateEntry,
  onDeleteEntry,
  onDeleteGoal,
  onBack,
}) => {
  const [nameInput, setNameInput] = useState(goal?.name ?? '');
  const [targetInput, setTargetInput] = useState(
    goal && goal.targetAmount > 0 ? formatAmountWithCommas(goal.targetAmount) : ''
  );
  const [targetDateInput, setTargetDateInput] = useState(
    isoToDdmmyyyy(goal?.targetDate || addMonthsIso(getTodayIso(), 12))
  );
  const [targetError, setTargetError] = useState<string | null>(null);
  const [targetFeedback, setTargetFeedback] = useState<string | null>(null);

  const [entryKind, setEntryKind] = useState<SavingsEntryKind>('add');
  const [addAmountStr, setAddAmountStr] = useState('');
  const [addDate, setAddDate] = useState(isoToDdmmyyyy(getTodayIso()));
  const [addNotes, setAddNotes] = useState('');
  const [allocateFromSavingMoney, setAllocateFromSavingMoney] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addSuccess, setAddSuccess] = useState<string | null>(null);
  const submitLockRef = useRef(false);

  const [editingEntry, setEditingEntry] = useState<SavingsEntry | null>(null);
  const [editAmountStr, setEditAmountStr] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);
  const [confirmDeleteGoal, setConfirmDeleteGoal] = useState(false);

  if (!goal) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-zinc-900 shadow-xs"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{strings.back}</span>
        </button>
      </div>
    );
  }

  const theme = getGoalThemeStyle(goal.category);
  const pctLabel = formatGoalProgressPercent(goal.progressPercentage);
  const isCustomGoal = !goal.isDefaultPreset;
  const canAllocateFromSavingMoney =
    entryKind === 'add' && goal.id !== 'goal_saving_money' && savingMoneyAvailable > 0;

  const parsedTypedAmount = parseAmountInput(addAmountStr);
  const previewAddAmount =
    entryKind === 'add' && parsedTypedAmount !== null && parsedTypedAmount > 0
      ? parsedTypedAmount
      : 0;
  const previewNewTotalSaved = goal.totalSaved + previewAddAmount;
  const previewRemainingAfterAdd =
    goal.targetAmount > 0 ? Math.max(0, goal.targetAmount - previewNewTotalSaved) : 0;

  const statusLabel = goal.isCompleted
    ? strings.statusCompletedLabel
    : goal.status === 'paused'
      ? strings.statusPausedLabel
      : strings.statusActiveLabel;
  const statusBadgeClass = goal.isCompleted
    ? 'bg-emerald-100 text-emerald-800'
    : goal.status === 'paused'
      ? 'bg-amber-100 text-amber-800'
      : 'bg-[#FFF3E0] text-[#F97316]';

  const handleSaveTarget = (e: React.FormEvent) => {
    e.preventDefault();
    setTargetError(null);
    setTargetFeedback(null);

    const trimmedName = nameInput.trim();
    if (isCustomGoal && !trimmedName) {
      setTargetError(strings.goalNameRequiredError);
      return;
    }

    const parsed = parseAmountInput(targetInput);
    if (parsed === null || (isCustomGoal ? parsed <= 0 : parsed < 0)) {
      setTargetError(
        isCustomGoal && (parsed === null || parsed <= 0)
          ? strings.goalTargetRequiredError
          : strings.invalidAmountError
      );
      return;
    }
    if (!isWithinFinancialLimit(parsed)) {
      setTargetError(AMOUNT_LIMIT_EXCEEDED_ERROR);
      return;
    }
    const isoDate = ddmmyyyyToIso(targetDateInput);
    if (!isoDate) {
      setTargetError(strings.invalidDateError);
      return;
    }

    if (onUpdateGoalDetails) {
      const res = onUpdateGoalDetails({
        goalId: goal.id,
        ...(isCustomGoal ? { name: trimmedName } : {}),
        targetAmount: parsed,
        targetDate: isoDate,
      });
      if (res && !res.ok) {
        setTargetError(res.error);
        return;
      }
    } else {
      onUpdateTarget(goal.id, parsed, isoDate);
    }

    setTargetInput(formatAmountWithCommas(parsed));
    setTargetFeedback(strings.targetUpdatedMsg);
    window.setTimeout(() => setTargetFeedback(null), 2600);
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    setAddError(null);
    setAddSuccess(null);

    const parsed = parseAmountInput(addAmountStr);
    if (parsed === null || parsed <= 0) {
      setAddError(strings.invalidAmountError);
      return;
    }
    if (!isWithinFinancialLimit(parsed)) {
      setAddError(AMOUNT_LIMIT_EXCEEDED_ERROR);
      return;
    }
    if (entryKind === 'add' && goal.totalSaved + parsed > MAX_FINANCIAL_LIMIT) {
      setAddError(TOTAL_LIMIT_EXCEEDED_ERROR);
      return;
    }
    const isoDate = ddmmyyyyToIso(addDate);
    if (!isoDate) {
      setAddError(strings.invalidDateError);
      return;
    }
    if (entryKind === 'withdraw' && parsed > goal.totalSaved) {
      setAddError(strings.withdrawExceedsSavedError);
      return;
    }
    if (
      entryKind === 'add' &&
      allocateFromSavingMoney &&
      canAllocateFromSavingMoney &&
      parsed > savingMoneyAvailable
    ) {
      setAddError(strings.insufficientSavingMoneyError);
      return;
    }

    submitLockRef.current = true;
    const res = onAddAmount(
      goal.id,
      parsed,
      isoDate,
      addNotes.trim(),
      entryKind,
      entryKind === 'add' && allocateFromSavingMoney && canAllocateFromSavingMoney
        ? 'goal_saving_money'
        : undefined
    );
    window.setTimeout(() => {
      submitLockRef.current = false;
    }, 250);

    if (res && !res.ok) {
      setAddError(res.error);
      return;
    }

    setAddAmountStr('');
    setAddNotes('');
    setAllocateFromSavingMoney(false);
    setAddSuccess(entryKind === 'withdraw' ? strings.withdrawSavedMsg : strings.savingAddedMsg);
    window.setTimeout(() => setAddSuccess(null), 2500);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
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
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-extrabold text-zinc-950">{goal.name}</h2>
              {isCustomGoal && (
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${statusBadgeClass}`}>
                  {statusLabel}
                </span>
              )}
            </div>
            <p className="truncate text-xs font-medium text-zinc-500">{goal.subtitle}</p>
          </div>
        </div>

        {isCustomGoal && (
          <button
            type="button"
            onClick={() => setConfirmDeleteGoal(true)}
            className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 text-xs font-semibold text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-4 w-4" />
            <span>{strings.deleteLabel}</span>
          </button>
        )}
      </div>

      {/* Progress Overview Card */}
      <section className={`rounded-[20px] border ${theme.borderTint} ${theme.cardBg} p-5 shadow-sm`}>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className={`flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-2xs ${theme.iconColor}`}>
              <GoalCategoryIcon category={goal.category} className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-zinc-600">{strings.kulBachat}</p>
              <p dir="ltr" className="break-words tabular-nums text-xl font-extrabold leading-tight text-zinc-950 sm:text-2xl">
                {formatCurrency(goal.totalSaved)}
              </p>
            </div>
          </div>

          <div className="text-end">
            <span dir="ltr" className="tabular-nums text-xl font-extrabold text-zinc-950">
              {pctLabel}
            </span>
            <p className="text-xs text-zinc-600">
              {goal.isCompleted ? strings.completedLabel : strings.progressLabel}
            </p>
          </div>
        </div>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-white/80">
          <div
            className={`h-full rounded-full transition-all duration-300 ${theme.progressFill}`}
            style={{
              width: `${
                goal.progressPercentage > 0
                  ? Math.min(100, Math.max(2, goal.progressPercentage))
                  : 0
              }%`,
            }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-white/90 p-3">
            <p className="text-[11px] font-medium text-zinc-500">{strings.targetAmountShort}</p>
            <p dir="ltr" className="tabular-nums mt-0.5 text-sm font-bold text-zinc-950 break-words">
              {formatCurrency(goal.targetAmount)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/90 p-3">
            <p className="text-[11px] font-medium text-zinc-500">{strings.remainingLabel}</p>
            <p dir="ltr" className="tabular-nums mt-0.5 text-sm font-bold text-zinc-950 break-words">
              {formatCurrency(goal.remainingAmount)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/90 p-3">
            <p className="text-[11px] font-medium text-zinc-500">{strings.todaysSavingLabel}</p>
            <p dir="ltr" className="tabular-nums mt-0.5 text-sm font-bold text-[#0B7A43] break-words">
              {formatCurrency(goal.todaysSaved)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/90 p-3">
            <p className="text-[11px] font-medium text-zinc-500">{strings.dailyPlanLabel}</p>
            <p dir="ltr" className="tabular-nums mt-0.5 text-sm font-bold text-[#F97316] break-words">
              {formatCurrency(goal.dailySuggestedSavings)}
            </p>
          </div>
        </div>

        {/* Status controls for custom goals: Pause / Resume / Complete */}
        {isCustomGoal && onUpdateGoalDetails && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-white/60 pt-3">
            <button
              type="button"
              onClick={() =>
                onUpdateGoalDetails({
                  goalId: goal.id,
                  status: goal.status === 'paused' ? 'active' : 'paused',
                })
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-zinc-800 shadow-2xs hover:bg-zinc-50"
            >
              {goal.status === 'paused' ? (
                <>
                  <PlayCircle className="h-4 w-4 text-[#0B7A43]" />
                  <span>{strings.resumeGoalBtn}</span>
                </>
              ) : (
                <>
                  <PauseCircle className="h-4 w-4 text-amber-600" />
                  <span>{strings.pauseGoalBtn}</span>
                </>
              )}
            </button>

            {!goal.isCompleted ? (
              <button
                type="button"
                onClick={() =>
                  onUpdateGoalDetails({
                    goalId: goal.id,
                    status: 'completed',
                  })
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0B7A43] px-3 text-xs font-bold text-white shadow-2xs hover:brightness-105"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{strings.markCompletedBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onUpdateGoalDetails({
                    goalId: goal.id,
                    status: 'active',
                  })
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#0B7A43] shadow-2xs hover:bg-emerald-50"
              >
                <PlayCircle className="h-4 w-4" />
                <span>{strings.resumeGoalBtn}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Add / Withdraw Saving Form */}
      <section className="rounded-[20px] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-zinc-950">
              {entryKind === 'withdraw' ? strings.withdrawSavingBtn : strings.addSavingTitle}
            </h3>
            <p className="text-xs font-medium text-zinc-500">
              {goal.name} · {strings.remainingLabel}:{' '}
              <span dir="ltr" className="font-bold text-zinc-700">
                {formatCurrency(goal.remainingAmount)}
              </span>
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-zinc-100 p-1">
            <button
              type="button"
              onClick={() => {
                setEntryKind('add');
                setAddError(null);
              }}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition-colors ${
                entryKind === 'add'
                  ? 'bg-[#0B7A43] text-white shadow-2xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              + {strings.addSavingTitle}
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryKind('withdraw');
                setAddError(null);
              }}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition-colors ${
                entryKind === 'withdraw'
                  ? 'bg-red-600 text-white shadow-2xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              - {strings.withdrawSavingBtn}
            </button>
          </div>
        </div>
        {addError && (
          <div className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
            {addError}
          </div>
        )}
        {addSuccess && (
          <div className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
            {addSuccess}
          </div>
        )}
        <form onSubmit={handleQuickAdd} className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-600">
                {entryKind === 'add'
                  ? withActiveCurrencyLabel(strings.todaysSavingAmountField)
                  : withActiveCurrencyLabel(strings.amountRsField)}
              </label>
              <AmountInput
                value={addAmountStr}
                onChange={setAddAmountStr}
                placeholder="200"
                className="min-h-[46px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/50 px-3.5 text-base font-bold text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-600">
                {strings.dateField}
              </label>
              <DateDdmmyyyyInput
                value={addDate}
                onChange={setAddDate}
                className="min-h-[46px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/50 px-3.5 text-sm text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
              />
            </div>
          </div>

          {entryKind === 'add' && previewAddAmount > 0 && (
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
              <div>
                <p className="text-[11px] font-medium text-zinc-600">{strings.previousSavedLabel}</p>
                <p dir="ltr" className="tabular-nums font-bold text-zinc-900">
                  {formatCurrency(goal.totalSaved)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-zinc-600">{strings.newTotalSavedLabel}</p>
                <p dir="ltr" className="tabular-nums font-extrabold text-[#0B7A43]">
                  {formatCurrency(previewNewTotalSaved)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-zinc-600">{strings.remainingLabel}</p>
                <p dir="ltr" className="tabular-nums font-bold text-[#F97316]">
                  {formatCurrency(previewRemainingAfterAdd)}
                </p>
              </div>
            </div>
          )}

          {canAllocateFromSavingMoney && (
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-[#FFF8F0]/60 px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-2 font-semibold text-zinc-800">
                <input
                  type="checkbox"
                  checked={allocateFromSavingMoney}
                  onChange={(e) => setAllocateFromSavingMoney(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#0B7A43]"
                />
                <span>{strings.allocateFromSavingMoneyLabel}</span>
              </span>
              <span dir="ltr" className="tabular-nums shrink-0 font-bold text-[#0B7A43]">
                {formatCurrency(savingMoneyAvailable)}
              </span>
            </label>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-600">
              {strings.noteOptionalField}
            </label>
            <input
              type="text"
              value={addNotes}
              onChange={(e) => setAddNotes(e.target.value)}
              placeholder="..."
              className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/50 px-3.5 text-sm text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold text-white shadow-sm hover:brightness-105 ${
              entryKind === 'withdraw'
                ? 'bg-gradient-to-r from-red-500 to-red-600'
                : 'bg-gradient-to-r from-[#FF8C42] to-[#F97316]'
            }`}
          >
            {entryKind === 'withdraw' ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{entryKind === 'withdraw' ? strings.withdrawSavingBtn : strings.confirmSavingBtn}</span>
          </button>
        </form>
      </section>

      {/* Edit Goal Name / Set Target Amount */}
      <section className="rounded-[20px] bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold text-zinc-950">
          {isCustomGoal ? strings.editGoalDetailsTitle : strings.setTargetTitle}
        </h3>
        <form
          onSubmit={handleSaveTarget}
          className={`mt-3 grid gap-3 sm:items-end ${isCustomGoal ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}
        >
          {isCustomGoal && (
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-zinc-600">
                {strings.goalNameLabel}
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/50 px-3.5 text-sm font-bold text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-600">
              {withActiveCurrencyLabel(strings.targetAmountField)}
            </label>
            <AmountInput
              value={targetInput}
              onChange={setTargetInput}
              placeholder="50,000"
              className="min-h-[46px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/50 px-3.5 text-sm font-bold text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-600">
              {strings.targetDateField}
            </label>
            <DateDdmmyyyyInput
              value={targetDateInput}
              onChange={setTargetDateInput}
              className="min-h-[46px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/50 px-3.5 text-sm text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className={`min-h-[46px] rounded-xl bg-[#0B7A43] px-4 text-sm font-semibold text-white transition-colors hover:brightness-105 ${
              isCustomGoal ? 'sm:col-span-2' : ''
            }`}
          >
            {isCustomGoal ? strings.saveChangesBtn : strings.saveTargetBtn}
          </button>
        </form>
        {targetError && (
          <p className="mt-2.5 text-xs font-semibold text-red-700">{targetError}</p>
        )}
        {targetFeedback && (
          <p className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            <span>{targetFeedback}</span>
          </p>
        )}
      </section>

      {/* Goal Entries History */}
      <section className="rounded-[20px] bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold text-zinc-950">
          {strings.savedHistoryTitle} (<span dir="ltr">{entries.length}</span>)
        </h3>
        {entries.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">{strings.noEntriesYetMsg}</p>
        ) : (
          <div className="mt-3 divide-y divide-zinc-100">
            {entries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p dir="ltr" className="tabular-nums w-fit text-sm font-semibold text-zinc-900">
                    {formatDisplayDateTime(entry.date, entry.createdAt)}
                  </p>
                  <p className="truncate text-xs text-zinc-500">
                    {entry.notes}
                    {entry.sourceGoalId
                      ? `${entry.notes ? ' · ' : ''}${strings.transferBadgeLabel}`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <span
                    dir="ltr"
                    className={`tabular-nums me-2 text-sm font-bold ${
                      entry.kind === 'withdraw' ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {entry.kind === 'withdraw' ? '-' : '+'}
                    {formatCurrency(entry.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEntry(entry);
                      setEditAmountStr(formatAmountWithCommas(entry.amount));
                      setEditDate(isoToDdmmyyyy(entry.date));
                      setEditNotes(entry.notes);
                      setEditError(null);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-600 hover:bg-orange-50"
                    aria-label={strings.editLabel}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingEntryId(entry.id)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-red-600 hover:bg-red-50"
                    aria-label={strings.deleteLabel}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Edit Entry Modal */}
      {editingEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingEntry(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              setEditError(null);
              const parsed = parseAmountInput(editAmountStr);
              if (parsed === null || parsed <= 0) {
                setEditError(strings.invalidAmountError);
                return;
              }
              if (!isWithinFinancialLimit(parsed)) {
                setEditError(AMOUNT_LIMIT_EXCEEDED_ERROR);
                return;
              }
              const isoDate = ddmmyyyyToIso(editDate);
              if (!isoDate) {
                setEditError(strings.invalidDateError);
                return;
              }
              const res = onUpdateEntry(editingEntry.id, parsed, isoDate, editNotes.trim());
              if (res && !res.ok) {
                setEditError(res.error);
                return;
              }
              setEditingEntry(null);
            }}
            className="w-full max-w-md space-y-4 rounded-[20px] bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-zinc-950">{strings.editSavingTitle}</h3>
            {editError && (
              <div className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {editError}
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-600">
                {withActiveCurrencyLabel(strings.amountRsField)}
              </label>
              <AmountInput
                value={editAmountStr}
                onChange={setEditAmountStr}
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-600">
                {strings.dateField}
              </label>
              <DateDdmmyyyyInput
                value={editDate}
                onChange={setEditDate}
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-600">
                {strings.noteOptionalField}
              </label>
              <input
                type="text"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="min-h-[44px] rounded-xl border border-zinc-200 px-4 text-sm font-semibold"
              >
                {strings.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#F97316] px-5 text-sm font-bold text-white"
              >
                {strings.saveChangesBtn}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingEntryId)}
        title="Delete Entry?"
        message="Kya aap waqai yeh bachat entry delete karna chahte hain? Total bachat khud update ho jayegi."
        confirmLabel={strings.deleteLabel}
        cancelLabel={strings.cancel}
        onConfirm={() => {
          if (deletingEntryId) onDeleteEntry(deletingEntryId);
          setDeletingEntryId(null);
        }}
        onCancel={() => setDeletingEntryId(null)}
      />

      <ConfirmDialog
        open={confirmDeleteGoal}
        title={strings.deleteGoalConfirmTitle}
        message={strings.deleteGoalConfirmMsg}
        confirmLabel={strings.deleteLabel}
        cancelLabel={strings.cancel}
        onConfirm={() => {
          setConfirmDeleteGoal(false);
          onDeleteGoal(goal.id);
        }}
        onCancel={() => setConfirmDeleteGoal(false)}
      />

      <ApnaBottomBrandingFooter />
    </div>
  );
};

