import React, { useMemo, useState } from 'react';
import { ArrowLeft, BarChart3, Briefcase, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { ApnaLogoMark } from '../components/ApnaLogo';
import { IncomeExpensePoint, IncomeVsExpenseGraph } from '../components/Charts';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AmountInput, DateDdmmyyyyInput } from '../components/FormattedInputs';
import { GoalCategoryIcon, getGoalThemeStyle } from '../components/GoalVisuals';
import { AppStrings } from '../i18n/appStrings';
import {
  BusinessEntry,
  DashboardSummary,
  GoalWithProgress,
  SavingsEntry,
} from '../types/apna';
import {
  getBusinessEntryIsoDate,
  parseBusinessAmount,
} from '../utils/businessCalculations';
import { formatDisplayDate, getTodayIso } from '../utils/calculations';
import {
  formatCurrency,
  formatSignedCurrency,
  withActiveCurrencyLabel,
} from '../utils/currency';
import {
  AMOUNT_LIMIT_EXCEEDED_ERROR,
  ddmmyyyyToIso,
  formatAmountWithCommas,
  isoToDdmmyyyy,
  isWithinFinancialLimit,
  parseAmountInput,
} from '../utils/numberAndDate';
import type { ActionResult } from './GoalDetailAndCreateScreens';

const BUSINESS_OPTION_ID = '__business__';
const MAIN_HOME_PRESET_GOAL_ORDER = [
  'goal_saving_money',
  'goal_emergency_fund',
  'goal_hajj_umrah',
  'goal_education',
  'goal_visit',
];

const HOME_TOOL_TITLE_KEY_MAP: Record<
  string,
  keyof Pick<
    AppStrings,
    | 'homeToolSavingMoney'
    | 'homeToolEmergency'
    | 'homeToolHajjUmrah'
    | 'homeToolEducation'
    | 'homeToolVisit'
  >
> = {
  goal_saving_money: 'homeToolSavingMoney',
  goal_emergency_fund: 'homeToolEmergency',
  goal_hajj_umrah: 'homeToolHajjUmrah',
  goal_education: 'homeToolEducation',
  goal_visit: 'homeToolVisit',
};

function getOrderedSaveGoals(goals: GoalWithProgress[]): GoalWithProgress[] {
  const byId = new Map(goals.map((g) => [g.id, g]));
  const orderedPresets: GoalWithProgress[] = [];
  for (const id of MAIN_HOME_PRESET_GOAL_ORDER) {
    const found = byId.get(id);
    if (found) orderedPresets.push(found);
  }
  const customGoals = goals.filter(
    (g) =>
      !g.isDefaultPreset &&
      g.id !== 'goal_daughters_wedding' &&
      !MAIN_HOME_PRESET_GOAL_ORDER.includes(g.id)
  );
  return [...orderedPresets, ...customGoals];
}

function getGoalDisplayTitle(goal: GoalWithProgress, strings: AppStrings): string {
  const key = HOME_TOOL_TITLE_KEY_MAP[goal.id];
  return key ? strings[key] : goal.name;
}

/* ---------------- SAVINGS TAB (Goals Summary + Full Savings History) ---------------- */
interface WalletScreenProps {
  summary: DashboardSummary;
  goals: GoalWithProgress[];
  entries: SavingsEntry[];
  businessBalance?: number;
  strings: AppStrings;
  onOpenGoalDetail: (goalId: string) => void;
  onOpenBusiness?: () => void;
  onOpenAddSaving?: () => void;
  onOpenInsights?: () => void;
  onUpdateEntry: (entryId: string, goalId: string, amount: number, date: string, notes: string) => ActionResult | void;
  onDeleteEntry: (entryId: string) => void;
}

export const WalletScreen: React.FC<WalletScreenProps> = ({
  summary,
  goals,
  entries,
  businessBalance = 0,
  strings,
  onOpenGoalDetail,
  onOpenBusiness,
  onOpenAddSaving,
  onOpenInsights,
  onUpdateEntry,
  onDeleteEntry,
}) => {
  const [goalFilter, setGoalFilter] = useState('ALL');
  const [editingEntry, setEditingEntry] = useState<SavingsEntry | null>(null);
  const [editAmountStr, setEditAmountStr] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editGoalId, setEditGoalId] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);

  const visibleGoals = useMemo(() => getOrderedSaveGoals(goals), [goals]);
  const goalMap = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);
  const filteredEntries = useMemo(
    () => (goalFilter === 'ALL' ? entries : entries.filter((e) => e.goalId === goalFilter)),
    [entries, goalFilter]
  );

  return (
    <div className="space-y-6">
      <section className="rounded-[20px] bg-gradient-to-br from-[#0B7A43] to-[#0E8F4E] p-6 text-white shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-100">{strings.kulBachat}</p>
            <h2 dir="ltr" className="tabular-nums mt-1 text-3xl font-extrabold w-fit">
              {formatCurrency(summary.totalSavings)}
            </h2>
            <p className="mt-1 text-xs text-emerald-100">{strings.walletSubtitle}</p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
            <Wallet className="h-6 w-6 text-white" />
          </div>
        </div>

        {(onOpenAddSaving || onOpenInsights) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {onOpenAddSaving && (
              <button
                type="button"
                onClick={onOpenAddSaving}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FF8C42] px-3.5 text-xs font-bold text-white shadow-xs hover:brightness-105"
              >
                <Plus className="h-4 w-4" />
                <span>{strings.addSavingTitle}</span>
              </button>
            )}
            {onOpenInsights && (
              <button
                type="button"
                onClick={onOpenInsights}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-xs font-bold text-white hover:bg-white/25"
              >
                <BarChart3 className="h-4 w-4" />
                <span>{strings.navInsights}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Goals Quick Balances */}
      <section className="rounded-[20px] bg-white p-5 shadow-sm">
        <h3 className="text-base font-extrabold text-zinc-950">{strings.goalsBreakdownTitle}</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => (onOpenBusiness ? onOpenBusiness() : onOpenAddSaving?.())}
            className="flex items-center justify-between rounded-2xl border border-emerald-700/20 bg-[#E8F5E9] p-3.5 text-start transition-transform hover:scale-[1.01]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#0B7A43]">
                <Briefcase className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-extrabold text-zinc-950">
                  {strings.homeToolBusiness}
                </p>
                <p className="truncate text-[11px] text-zinc-600">{strings.businessSub}</p>
              </div>
            </div>
            <span
              dir="ltr"
              className={`tabular-nums text-sm font-extrabold shrink-0 ms-2 ${
                businessBalance < 0 ? 'text-red-700' : 'text-zinc-950'
              }`}
            >
              {formatSignedCurrency(businessBalance)}
            </span>
          </button>

          {visibleGoals.map((g) => {
            const theme = getGoalThemeStyle(g.category);
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onOpenGoalDetail(g.id)}
                className={`flex items-center justify-between rounded-2xl border ${theme.borderTint} ${theme.cardBg} p-3.5 text-start transition-transform hover:scale-[1.01]`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white ${theme.iconColor}`}>
                    <GoalCategoryIcon category={g.category} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-zinc-950">
                      {getGoalDisplayTitle(g, strings)}
                    </p>
                    <p className="text-[11px] text-zinc-600">{g.subtitle}</p>
                  </div>
                </div>
                <span dir="ltr" className="tabular-nums text-sm font-extrabold text-zinc-950 shrink-0 ms-2">
                  {formatCurrency(g.totalSaved)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Savings History */}
      <section className="rounded-[20px] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-extrabold text-zinc-950">
            {strings.savedHistoryTitle} (<span dir="ltr">{filteredEntries.length}</span>)
          </h3>
          <select
            value={goalFilter}
            onChange={(e) => setGoalFilter(e.target.value)}
            className="min-h-[40px] rounded-xl border border-zinc-200 bg-[#FFF8F0]/60 px-3 text-xs font-semibold text-zinc-800"
          >
            <option value="ALL">{strings.allGoalsOption}</option>
            {visibleGoals.map((g) => (
              <option key={g.id} value={g.id}>
                {getGoalDisplayTitle(g, strings)}
              </option>
            ))}
          </select>
        </div>

        {filteredEntries.length === 0 ? (
          <p className="mt-4 text-sm text-zinc-500">{strings.noEntriesYetMsg}</p>
        ) : (
          <div className="mt-3 divide-y divide-zinc-100">
            {filteredEntries.map((entry) => {
              const goal = goalMap.get(entry.goalId);
              return (
                <div key={entry.id} className="flex items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-zinc-950">
                      {goal ? goal.name : 'Savings'}
                    </p>
                    <p className="truncate text-xs text-zinc-500">
                      <span dir="ltr" className="tabular-nums">
                        {formatDisplayDate(entry.date)}
                      </span>
                      {entry.notes ? ` · ${entry.notes}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <span
                      dir="ltr"
                      className={`tabular-nums me-2 text-sm font-extrabold ${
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
                        setEditGoalId(entry.goalId);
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
              );
            })}
          </div>
        )}
      </section>

      {editingEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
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
              const res = onUpdateEntry(editingEntry.id, editGoalId, parsed, isoDate, editNotes.trim());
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
                {strings.selectGoalLabel}
              </label>
              <select
                value={editGoalId}
                onChange={(e) => setEditGoalId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 px-3 text-sm"
              >
                {visibleGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {getGoalDisplayTitle(g, strings)}
                  </option>
                ))}
              </select>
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
                className="min-h-[44px] rounded-xl bg-[#0B7A43] px-5 text-sm font-bold text-white"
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
        message="Kya aap waqai yeh entry delete karna chahte hain?"
        confirmLabel={strings.deleteLabel}
        cancelLabel={strings.cancel}
        onConfirm={() => {
          if (deletingEntryId) onDeleteEntry(deletingEntryId);
          setDeletingEntryId(null);
        }}
        onCancel={() => setDeletingEntryId(null)}
      />
    </div>
  );
};

/* ---------------- ADD SAVING SCREEN ---------------- */
interface AddSavingScreenProps {
  goals: GoalWithProgress[];
  businessBalance?: number;
  strings: AppStrings;
  onSaveAmount: (payload: {
    goalId: string;
    amount: number;
    date: string;
    notes: string;
  }) => ActionResult | void;
  onSaveBusinessEarning?: (payload: {
    amount: number;
    date: string;
    notes: string;
  }) => ActionResult | void;
  onCancel: () => void;
}

export const AddSavingScreen: React.FC<AddSavingScreenProps> = ({
  goals,
  businessBalance = 0,
  strings,
  onSaveAmount,
  onSaveBusinessEarning,
  onCancel,
}) => {
  const orderedGoals = useMemo(() => getOrderedSaveGoals(goals), [goals]);
  const [goalId, setGoalId] = useState(
    onSaveBusinessEarning ? BUSINESS_OPTION_ID : orderedGoals[0]?.id ?? ''
  );
  const [amountStr, setAmountStr] = useState('');
  const [dateStr, setDateStr] = useState(isoToDdmmyyyy(getTodayIso()));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const isBusinessSelected =
    Boolean(onSaveBusinessEarning) && goalId === BUSINESS_OPTION_ID;
  const effectiveGoalId = isBusinessSelected
    ? BUSINESS_OPTION_ID
    : orderedGoals.some((g) => g.id === goalId)
      ? goalId
      : onSaveBusinessEarning
        ? BUSINESS_OPTION_ID
        : orderedGoals[0]?.id ?? '';
  const selectedGoal = isBusinessSelected
    ? undefined
    : orderedGoals.find((g) => g.id === effectiveGoalId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = parseAmountInput(amountStr);
    if (parsed === null || parsed <= 0) {
      setError(strings.invalidAmountError);
      return;
    }
    if (!isWithinFinancialLimit(parsed)) {
      setError(AMOUNT_LIMIT_EXCEEDED_ERROR);
      return;
    }
    const isoDate = ddmmyyyyToIso(dateStr);
    if (!isoDate) {
      setError(strings.invalidDateError);
      return;
    }
    if (!effectiveGoalId) return;
    if (effectiveGoalId === BUSINESS_OPTION_ID && onSaveBusinessEarning) {
      const res = onSaveBusinessEarning({
        amount: parsed,
        date: isoDate,
        notes: notes.trim(),
      });
      if (res && !res.ok) {
        setError(res.error);
      }
      return;
    }
    const res = onSaveAmount({
      goalId: effectiveGoalId,
      amount: parsed,
      date: isoDate,
      notes: notes.trim(),
    });
    if (res && !res.ok) {
      setError(res.error);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Clean Add Saving Header */}
      <section className="flex items-center justify-between gap-3 rounded-[20px] bg-gradient-to-r from-[#0B7A43] to-[#0E8F4E] p-4 text-white shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <ApnaLogoMark sizeClass="h-10 w-10" />
          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold">{strings.addSavingTitle}</h2>
            <p className="truncate text-xs text-emerald-100">{strings.addSavingSub}</p>
          </div>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
          <Wallet className="h-6 w-6" />
        </span>
      </section>

      {error && (
        <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 rounded-[20px] bg-white p-6 shadow-sm">
        <div>
          <label className="mb-2 block text-xs font-bold text-zinc-700">
            {strings.selectGoalLabel}
          </label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {onSaveBusinessEarning && (
              <button
                type="button"
                onClick={() => setGoalId(BUSINESS_OPTION_ID)}
                className={`flex items-center gap-2.5 rounded-2xl border p-3 text-start transition-all ${
                  effectiveGoalId === BUSINESS_OPTION_ID
                    ? 'border-[#0B7A43] bg-emerald-50 ring-2 ring-[#0B7A43]/20'
                    : 'border-emerald-700/20 bg-[#E8F5E9] hover:brightness-98'
                }`}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#0B7A43]">
                  <Briefcase className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-extrabold text-zinc-950">
                    {strings.homeToolBusiness}
                  </p>
                  <p className="truncate text-[10px] text-zinc-600">{strings.businessSub}</p>
                </div>
              </button>
            )}

            {orderedGoals.map((g) => {
              const selected = g.id === effectiveGoalId;
              const theme = getGoalThemeStyle(g.category);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGoalId(g.id)}
                  className={`flex items-center gap-2.5 rounded-2xl border p-3 text-start transition-all ${
                    selected
                      ? 'border-[#0B7A43] bg-emerald-50 ring-2 ring-[#0B7A43]/20'
                      : `${theme.borderTint} ${theme.cardBg} hover:brightness-98`
                  }`}
                >
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white ${theme.iconColor}`}>
                    <GoalCategoryIcon category={g.category} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-extrabold text-zinc-950">
                      {getGoalDisplayTitle(g, strings)}
                    </p>
                    <p className="truncate text-[10px] text-zinc-600">{g.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-zinc-700">
              {withActiveCurrencyLabel(strings.amountRsField)}
            </label>
            <AmountInput
              value={amountStr}
              onChange={setAmountStr}
              placeholder="50,000"
              className="min-h-[50px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/50 px-4 text-lg font-extrabold text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-zinc-700">
              {strings.dateField}
            </label>
            <DateDdmmyyyyInput
              value={dateStr}
              onChange={setDateStr}
              className="min-h-[50px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/50 px-4 text-sm text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
            />
          </div>
        </div>

        {effectiveGoalId === BUSINESS_OPTION_ID ? (
          <div className="rounded-2xl bg-[#FFF8F0] px-4 py-3 text-xs text-zinc-700">
            <strong>{strings.homeToolBusiness}</strong>:{' '}
            <strong
              dir="ltr"
              className={`tabular-nums ${businessBalance < 0 ? 'text-red-700' : 'text-zinc-950'}`}
            >
              {formatSignedCurrency(businessBalance)}
            </strong>
          </div>
        ) : (
          selectedGoal && (
            <div className="rounded-2xl bg-[#FFF8F0] px-4 py-3 text-xs text-zinc-700">
              <strong>{getGoalDisplayTitle(selectedGoal, strings)}</strong>:{' '}
              <strong dir="ltr" className="tabular-nums text-zinc-950">
                {formatCurrency(selectedGoal.totalSaved)}
              </strong>{' '}
              /{' '}
              <strong dir="ltr" className="tabular-nums text-zinc-950">
                {formatCurrency(selectedGoal.targetAmount)}
              </strong>
            </div>
          )
        )}

        <div>
          <label className="mb-1 block text-xs font-bold text-zinc-700">
            {strings.noteOptionalField}
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="..."
            className="min-h-[46px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/50 px-4 text-sm text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
          />
        </div>

        <div className="flex gap-3 pt-1">
          <button
            type="submit"
            className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF8C42] to-[#F97316] px-6 text-sm font-bold text-white shadow-sm hover:brightness-105"
          >
            <Plus className="h-4 w-4" />
            <span>{strings.saveAmountBtn}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[52px] rounded-xl border border-zinc-200 bg-white px-5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
          >
            {strings.cancel}
          </button>
        </div>
      </form>
    </div>
  );
};

/* ---------------- INSIGHTS SCREEN (4 Boxes + Income vs Expense Graph + Faida/Nuksan Text) ---------------- */
interface InsightsScreenProps {
  totalIncome: number;
  totalExpense: number;
  thisMonthIncome: number;
  thisMonthExpense: number;
  businessEntries: BusinessEntry[];
  onBack?: () => void;
}

function formatShortDateLabel(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || 'Today';
  const [, m, d] = isoDate.split('-');
  return `${d}/${m}`;
}

export const InsightsScreen: React.FC<InsightsScreenProps> = ({
  totalIncome,
  totalExpense,
  thisMonthIncome,
  thisMonthExpense,
  businessEntries,
  onBack,
}) => {
  const totalSaving = totalIncome - totalExpense;
  const thisMonthSaving = thisMonthIncome - thisMonthExpense;

  const graphPoints = useMemo<IncomeExpensePoint[]>(() => {
    const byDate = new Map<string, { income: number; expense: number }>();

    for (const entry of businessEntries) {
      if (entry.tool !== 'earning' && entry.tool !== 'expense') continue;
      const amt = parseBusinessAmount(entry.answers.q3);
      if (amt <= 0) continue;
      const isoDate = getBusinessEntryIsoDate(entry);
      const prev = byDate.get(isoDate) ?? { income: 0, expense: 0 };
      if (entry.tool === 'earning') {
        prev.income += amt;
      } else {
        prev.expense += amt;
      }
      byDate.set(isoDate, prev);
    }

    const sortedDates = Array.from(byDate.keys()).sort();
    if (sortedDates.length === 0) {
      const todayIso = getTodayIso();
      return [
        {
          dateIso: todayIso,
          label: 'Start',
          income: 0,
          expense: 0,
          dayIncome: 0,
          dayExpense: 0,
        },
        {
          dateIso: todayIso,
          label: formatShortDateLabel(todayIso),
          income: totalIncome,
          expense: totalExpense,
          dayIncome: totalIncome,
          dayExpense: totalExpense,
        },
      ];
    }

    let runningIncome = 0;
    let runningExpense = 0;
    const fullSeries: IncomeExpensePoint[] = sortedDates.map((dateIso) => {
      const day = byDate.get(dateIso) ?? { income: 0, expense: 0 };
      runningIncome += day.income;
      runningExpense += day.expense;
      return {
        dateIso,
        label: formatShortDateLabel(dateIso),
        income: runningIncome,
        expense: runningExpense,
        dayIncome: day.income,
        dayExpense: day.expense,
      };
    });

    if (fullSeries.length === 1) {
      return [
        {
          dateIso: fullSeries[0].dateIso,
          label: 'Start',
          income: 0,
          expense: 0,
          dayIncome: 0,
          dayExpense: 0,
        },
        fullSeries[0],
      ];
    }

    if (fullSeries.length > 8) {
      const cutoff = fullSeries.length - 8;
      const base = fullSeries[cutoff - 1];
      return [
        {
          dateIso: base.dateIso,
          label: 'Prev',
          income: base.income,
          expense: base.expense,
          dayIncome: 0,
          dayExpense: 0,
        },
        ...fullSeries.slice(cutoff),
      ];
    }

    return fullSeries;
  }, [businessEntries, totalIncome, totalExpense]);

  const boxes = [
    { id: 'income', title: 'Total Income', amount: totalIncome, tone: 'income' as const },
    { id: 'expense', title: 'Total Expense', amount: totalExpense, tone: 'expense' as const },
    { id: 'total_saving', title: 'Total Saving', amount: totalSaving, tone: 'saving' as const },
    { id: 'month_saving', title: 'This Month Saving', amount: thisMonthSaving, tone: 'saving' as const },
  ];

  const isProfit = totalIncome > totalExpense;
  const isLoss = totalExpense > totalIncome;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white text-zinc-800 shadow-xs hover:bg-emerald-50"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
          </button>
        )}
        <div>
          <h2 className="text-xl font-extrabold text-zinc-950">Insights</h2>
          <p className="text-xs font-medium text-zinc-500">
            Total Income, Total Expense, Total Saving &amp; This Month Saving
          </p>
        </div>
      </div>

      {/* 4 Boxes - 2 on top, 2 on bottom; every box has blue line on top and red line at bottom */}
      <section className="grid grid-cols-2 gap-3.5">
        {boxes.map((box) => {
          const amountColorClass =
            box.tone === 'income'
              ? 'text-[#2563EB]'
              : box.tone === 'expense'
                ? 'text-[#DC2626]'
                : box.amount < 0
                  ? 'text-[#DC2626]'
                  : box.amount > 0
                    ? 'text-[#0B7A43]'
                    : 'text-zinc-950';

          return (
            <div
              key={box.id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs"
            >
              {/* Blue line on top */}
              <div className="h-1.5 w-full bg-[#2563EB]" />

              <div className="min-w-0 p-4">
                <p className="text-xs font-bold text-zinc-600">{box.title}</p>
                <p
                  dir="ltr"
                  className={`break-words tabular-nums mt-2 text-base font-extrabold leading-tight sm:text-xl ${amountColorClass}`}
                >
                  {formatSignedCurrency(box.amount)}
                </p>
              </div>

              {/* Red line at bottom */}
              <div className="h-1.5 w-full bg-[#DC2626]" />
            </div>
          );
        })}
      </section>

      {/* Income vs Expense Graph + Profit/Loss Status Text */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs space-y-3">
        <IncomeVsExpenseGraph
          points={graphPoints}
          totalIncome={totalIncome}
          totalExpense={totalExpense}
        />

        {isProfit && (
          <p className="rounded-xl bg-emerald-50 py-2 text-center text-xs font-extrabold text-[#0B7A43]">
            Aap faida me hain
          </p>
        )}

        {isLoss && (
          <p className="rounded-xl bg-red-50 py-2 text-center text-xs font-extrabold text-[#DC2626]">
            Aap nuksan me hain
          </p>
        )}
      </section>
    </div>
  );
};
