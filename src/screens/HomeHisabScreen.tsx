import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Pencil,
  PieChart,
  PlusCircle,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { HomeHisabPieChart } from '../components/Charts';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AmountInput, DateDdmmyyyyInput } from '../components/FormattedInputs';
import { AppStrings } from '../i18n/appStrings';
import { HomeHisabEntry, HomeHisabType, LanguageCode } from '../types/apna';
import { getTodayIso } from '../utils/calculations';
import { formatCurrency } from '../utils/currency';
import {
  calculateHomeHisabSummary,
  HomeHisabPeriodFilter,
} from '../utils/homeHisabCalculations';
import {
  AMOUNT_LIMIT_EXCEEDED_ERROR,
  ddmmyyyyToIso,
  formatAmountWithCommas,
  isoToDdmmyyyy,
  isWithinFinancialLimit,
  parseAmountInput,
} from '../utils/numberAndDate';

interface HomeHisabScreenProps {
  entries: HomeHisabEntry[];
  language: LanguageCode;
  strings: AppStrings;
  onSaveEntry: (payload: {
    id?: string;
    type: HomeHisabType;
    amount: number;
    partyOrItem: string;
    date: string;
  }) => { ok: boolean; error?: string };
  onDeleteEntry: (entryId: string) => void;
  onBack: () => void;
}

const PERIOD_OPTIONS: Array<{ key: HomeHisabPeriodFilter; en: string; ur: string }> = [
  { key: 'ALL', en: 'All', ur: 'مکمل' },
  { key: 'DAILY', en: 'Daily', ur: 'روزانہ' },
  { key: 'WEEKLY', en: 'Weekly', ur: 'ہفتہ وار' },
  { key: 'MONTHLY', en: 'Monthly', ur: 'ماہانہ' },
];

export const HomeHisabScreen: React.FC<HomeHisabScreenProps> = ({
  entries,
  language,
  strings,
  onSaveEntry,
  onDeleteEntry,
  onBack,
}) => {
  const isUrdu = language === 'ur';
  const [period, setPeriod] = useState<HomeHisabPeriodFilter>('ALL');

  // Active form modal state (strictly 3 questions for Income or Expense)
  const [formType, setFormType] = useState<HomeHisabType | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [partyOrItem, setPartyOrItem] = useState('');
  const [dateInput, setDateInput] = useState(() => isoToDdmmyyyy(getTodayIso()));
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HomeHisabEntry | null>(null);

  const summary = useMemo(
    () => calculateHomeHisabSummary(entries, period),
    [entries, period]
  );

  const openNewForm = (type: HomeHisabType) => {
    setFormType(type);
    setEditingId(null);
    setAmountInput('');
    setPartyOrItem('');
    setDateInput(isoToDdmmyyyy(getTodayIso()));
    setFormError(null);
  };

  const openEditForm = (entry: HomeHisabEntry) => {
    setFormType(entry.type);
    setEditingId(entry.id);
    setAmountInput(formatAmountWithCommas(entry.amount));
    setPartyOrItem(entry.partyOrItem);
    setDateInput(isoToDdmmyyyy(entry.date) || isoToDdmmyyyy(getTodayIso()));
    setFormError(null);
  };

  const closeForm = () => {
    setFormType(null);
    setEditingId(null);
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formType) return;
    setFormError(null);

    const parsedAmount = parseAmountInput(amountInput);
    if (parsedAmount === null || parsedAmount <= 0) {
      setFormError(strings.invalidAmountError);
      return;
    }
    if (!isWithinFinancialLimit(parsedAmount)) {
      setFormError(AMOUNT_LIMIT_EXCEEDED_ERROR);
      return;
    }

    const trimmedDetail = partyOrItem.trim();
    if (!trimmedDetail) {
      setFormError(
        formType === 'income'
          ? 'Please enter from whom or where you earned it.'
          : 'Please enter what you spent money on.'
      );
      return;
    }

    const isoDate = ddmmyyyyToIso(dateInput);
    if (!isoDate) {
      setFormError(strings.invalidDateError);
      return;
    }

    const res = onSaveEntry({
      ...(editingId ? { id: editingId } : {}),
      type: formType,
      amount: parsedAmount,
      partyOrItem: trimmedDetail,
      date: isoDate,
    });

    if (!res.ok) {
      setFormError(res.error ?? strings.storageSaveError);
      return;
    }

    closeForm();
    setFeedback(
      formType === 'income'
        ? isUrdu
          ? 'آمدنی محفوظ ہو گئی!'
          : 'Income saved to Home Hisab!'
        : isUrdu
          ? 'خرچہ محفوظ ہو گیا!'
          : 'Expense saved to Home Hisab!'
    );
    window.setTimeout(() => setFeedback(null), 2600);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-white text-zinc-800 shadow-xs hover:bg-orange-50"
            aria-label={strings.back}
          >
            <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
          </button>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-extrabold text-zinc-950">
              {isUrdu ? 'گھر کا حساب · Home Hisab' : 'Home Hisab'}
            </h2>
            <p className="truncate text-xs font-medium text-zinc-500">
              {isUrdu
                ? 'روزمرہ کمائی، خرچہ اور بقایا بجٹ'
                : 'Household Kamai, Kharcha & Baqaya Budget'}
            </p>
          </div>
        </div>
      </div>

      {/* Period Filters: All | Daily | Weekly | Monthly */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-emerald-900/10 bg-white p-1.5 shadow-2xs">
        {PERIOD_OPTIONS.map((opt) => {
          const active = period === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => setPeriod(opt.key)}
              className={`min-h-[40px] rounded-xl px-2 text-xs font-extrabold transition-colors ${
                active
                  ? 'bg-[#0B7A43] text-white shadow-2xs'
                  : 'text-zinc-600 hover:bg-emerald-50 hover:text-zinc-900'
              }`}
            >
              {isUrdu ? opt.ur : opt.en}
            </button>
          );
        })}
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

      {/* 4 Financial Cards: Kamai, Kharcha, Total Kharcha, Baqaya Budget */}
      <section className="grid grid-cols-2 gap-3">
        {/* Card 1: Kamai (Blue) */}
        <div className="min-w-0 rounded-2xl border border-blue-100 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold tracking-wide text-[#2563EB] uppercase">
              {isUrdu ? 'کمائی · Kamai' : 'Kamai · Income'}
            </span>
            <TrendingUp className="h-4 w-4 shrink-0 text-[#2563EB]" />
          </div>
          <p dir="ltr" className="tabular-nums mt-2 break-words text-base font-extrabold leading-tight text-zinc-950 sm:text-lg">
            {formatCurrency(summary.periodIncome)}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
            {PERIOD_OPTIONS.find((p) => p.key === period)?.en} Earned
          </p>
        </div>

        {/* Card 2: Kharcha (Red) */}
        <div className="min-w-0 rounded-2xl border border-red-100 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold tracking-wide text-[#DC2626] uppercase">
              {isUrdu ? 'خرچہ · Kharcha' : 'Kharcha · Expense'}
            </span>
            <TrendingDown className="h-4 w-4 shrink-0 text-[#DC2626]" />
          </div>
          <p dir="ltr" className="tabular-nums mt-2 break-words text-base font-extrabold leading-tight text-zinc-950 sm:text-lg">
            {formatCurrency(summary.periodExpense)}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
            {PERIOD_OPTIONS.find((p) => p.key === period)?.en} Spent
          </p>
        </div>

        {/* Card 3: Total Kharcha (All-time cumulative expense) */}
        <div className="min-w-0 rounded-2xl border border-orange-100 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold tracking-wide text-[#F97316] uppercase">
              {isUrdu ? 'کل خرچہ · Total Kharcha' : 'Total Kharcha'}
            </span>
            <Wallet className="h-4 w-4 shrink-0 text-[#F97316]" />
          </div>
          <p dir="ltr" className="tabular-nums mt-2 break-words text-base font-extrabold leading-tight text-zinc-950 sm:text-lg">
            {formatCurrency(summary.totalExpense)}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
            {isUrdu ? 'اب تک کا کل خرچہ' : 'All-Time Expense'}
          </p>
        </div>

        {/* Card 4: Baqaya Budget (Green — Never negative, clamped at 0) */}
        <div className="min-w-0 rounded-2xl border border-emerald-200 bg-gradient-to-br from-[#F4FAF6] to-white p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold tracking-wide text-[#0B7A43] uppercase">
              {isUrdu ? 'بقایا بجٹ · Baqaya' : 'Baqaya Budget'}
            </span>
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0B7A43]" />
          </div>
          <p dir="ltr" className="tabular-nums mt-2 break-words text-base font-extrabold leading-tight text-[#0B7A43] sm:text-lg">
            {formatCurrency(summary.remainingBudget)}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-zinc-500">
            {isUrdu ? 'ہوم بیلنس میں شامل' : 'Added to Home Balance'}
          </p>
        </div>
      </section>

      {/* Isolated Overspending Alert (Shown separately when Total Expense > Total Income) */}
      {summary.overspending > 0 && (
        <section
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"
        >
          <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#DC2626]" />
          <div>
            <p className="font-extrabold">
              {isUrdu ? 'اضافی خرچہ (Overspending):' : 'Overspending Alert:'}{' '}
              <span dir="ltr" className="tabular-nums">
                {formatCurrency(summary.overspending)}
              </span>
            </p>
            <p className="mt-0.5 font-medium text-red-800">
              {isUrdu
                ? 'بقایا بجٹ 0 ہے اور آپ کی دیگر بچت اور کاروباری رقوم بالکل محفوظ ہیں۔'
                : 'Baqaya Budget is clamped at 0. Your savings goals, maps, and business funds remain completely untouched.'}
            </p>
          </div>
        </section>
      )}

      {/* Action Buttons: + Add Income | - Add Expense */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => openNewForm('income')}
          className="flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#0B7A43] px-4 text-xs font-extrabold text-white shadow-sm transition-all hover:brightness-105 active:scale-[0.99] sm:text-sm"
        >
          <PlusCircle className="h-4.5 w-4.5 shrink-0" />
          <span>{isUrdu ? 'کمائی درج کریں · Income' : '+ Add Income'}</span>
        </button>

        <button
          type="button"
          onClick={() => openNewForm('expense')}
          className="flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border border-orange-200 bg-gradient-to-r from-[#FF8C42] to-[#F97316] px-4 text-xs font-extrabold text-white shadow-sm transition-all hover:brightness-105 active:scale-[0.99] sm:text-sm"
        >
          <TrendingDown className="h-4.5 w-4.5 shrink-0" />
          <span>{isUrdu ? 'خرچہ درج کریں · Expense' : '- Add Expense'}</span>
        </button>
      </div>

      {/* Financial Overview Pie Chart (Blue / Green / Red) */}
      <section className="rounded-[22px] border border-emerald-900/10 bg-white p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-[#0B7A43]">
              <PieChart className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-zinc-950">
                {isUrdu ? 'مالیاتی جائزہ · Financial Overview' : 'Financial Overview'}
              </h3>
              <p className="text-[11px] font-medium text-zinc-500">
                {isUrdu ? 'محفوظ شدہ اندراجات کا خلاصہ' : 'Live distribution from saved transactions'}
              </p>
            </div>
          </div>
          <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#0B7A43]">
            {PERIOD_OPTIONS.find((p) => p.key === period)?.en}
          </span>
        </div>

        <HomeHisabPieChart
          income={summary.periodIncome}
          remainingBudget={summary.periodRemaining}
          expense={summary.periodExpense}
          overspending={summary.periodOverspending}
          incomeLabel={isUrdu ? 'کمائی (Kamai)' : 'Kamai · Income'}
          remainingLabel={isUrdu ? 'بقایا بجٹ (Baqaya)' : 'Baqaya Budget'}
          expenseLabel={isUrdu ? 'خرچہ (Kharcha)' : 'Kharcha · Expense'}
        />
      </section>

      {/* Transactions History */}
      <section className="rounded-[22px] border border-emerald-900/10 bg-white p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-zinc-950">
            {isUrdu ? 'حالیہ اندراجات · Transactions' : 'Saved Transactions'}
          </h3>
          <span className="tabular-nums text-xs font-bold text-zinc-500">
            {summary.filteredEntries.length}
          </span>
        </div>

        {summary.filteredEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-200 bg-[#FFF8F0]/50 p-6 text-center text-xs font-semibold text-zinc-500">
            {isUrdu
              ? 'اس مدت میں ابھی کوئی اندراج نہیں۔ اوپر سے کمائی یا خرچہ شامل کریں۔'
              : 'No entries in this period yet. Tap Add Income or Add Expense above.'}
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {summary.filteredEntries.map((entry) => {
              const isIncome = entry.type === 'income';
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isIncome
                          ? 'bg-blue-50 text-[#2563EB]'
                          : 'bg-red-50 text-[#DC2626]'
                      }`}
                    >
                      {isIncome ? (
                        <TrendingUp className="h-4.5 w-4.5" />
                      ) : (
                        <TrendingDown className="h-4.5 w-4.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-zinc-950">
                        {entry.partyOrItem}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                        <Calendar className="h-3 w-3 shrink-0" />
                        <span dir="ltr" className="tabular-nums">
                          {isoToDdmmyyyy(entry.date)}
                        </span>
                        <span>·</span>
                        <span className={isIncome ? 'text-[#2563EB]' : 'text-[#DC2626]'}>
                          {isIncome ? 'Kamai' : 'Kharcha'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      dir="ltr"
                      className={`tabular-nums text-xs font-extrabold sm:text-sm ${
                        isIncome ? 'text-[#2563EB]' : 'text-[#DC2626]'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(entry.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditForm(entry)}
                      aria-label={strings.editLabel}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(entry)}
                      aria-label={strings.deleteLabel}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* STRICT 3-QUESTION MODAL FORM (Income OR Expense) */}
      {formType && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={closeForm}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={formType === 'income' ? 'Income Form' : 'Expense Form'}
            className="w-full max-w-md rounded-[24px] border border-emerald-900/10 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                    formType === 'income'
                      ? 'bg-blue-50 text-[#2563EB]'
                      : 'bg-red-50 text-[#DC2626]'
                  }`}
                >
                  {formType === 'income' ? (
                    <TrendingUp className="h-5 w-5" />
                  ) : (
                    <TrendingDown className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-zinc-950">
                    {editingId
                      ? formType === 'income'
                        ? 'Edit Income'
                        : 'Edit Expense'
                      : formType === 'income'
                        ? 'Add Income · کمائی'
                        : 'Add Expense · خرچہ'}
                  </h3>
                  <p className="text-[11px] font-medium text-zinc-500">
                    {formType === 'income'
                      ? 'Adds to your Home Baqaya Budget'
                      : 'Deducts from your Home Baqaya Budget'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeForm}
                aria-label={strings.close}
                className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {formError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Question 1 */}
              <div>
                <label
                  htmlFor="home-hisab-q1"
                  className="mb-1 block text-xs font-extrabold text-zinc-800"
                >
                  {formType === 'income'
                    ? '1. What did you earn?'
                    : '1. How much did you spend?'}
                </label>
                <AmountInput
                  id="home-hisab-q1"
                  value={amountInput}
                  onChange={setAmountInput}
                  placeholder="1,000"
                  className="min-h-[46px] w-full rounded-xl border border-emerald-200 bg-[#FFF8F0]/40 px-3.5 text-sm font-extrabold text-zinc-950 focus:border-[#0B7A43] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Question 2 */}
              <div>
                <label
                  htmlFor="home-hisab-q2"
                  className="mb-1 block text-xs font-extrabold text-zinc-800"
                >
                  {formType === 'income'
                    ? '2. From whom or where did you earn it?'
                    : '2. What did you spend money on?'}
                </label>
                <input
                  id="home-hisab-q2"
                  type="text"
                  value={partyOrItem}
                  onChange={(e) => setPartyOrItem(e.target.value)}
                  placeholder={
                    formType === 'income'
                      ? 'e.g. Salary, Shop Sale, Client'
                      : 'e.g. Groceries, Utility Bill, Transport'
                  }
                  className="min-h-[46px] w-full rounded-xl border border-emerald-200 bg-[#FFF8F0]/40 px-3.5 text-sm font-semibold text-zinc-950 focus:border-[#0B7A43] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Question 3 */}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="home-hisab-q3"
                    className="block text-xs font-extrabold text-zinc-800"
                  >
                    3. On which date?
                  </label>
                  <button
                    type="button"
                    onClick={() => setDateInput(isoToDdmmyyyy(getTodayIso()))}
                    className="text-[11px] font-bold text-[#0B7A43] hover:underline"
                  >
                    Today
                  </button>
                </div>
                <DateDdmmyyyyInput
                  id="home-hisab-q3"
                  value={dateInput}
                  onChange={setDateInput}
                  className="min-h-[46px] w-full rounded-xl border border-emerald-200 bg-[#FFF8F0]/40 px-3.5 text-sm font-semibold text-zinc-950 focus:border-[#0B7A43] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeForm}
                  className="min-h-[46px] rounded-xl border border-zinc-200 px-4 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
                >
                  {strings.cancel}
                </button>
                <button
                  type="submit"
                  className={`min-h-[46px] flex-1 rounded-xl px-5 text-xs font-extrabold text-white shadow-sm hover:brightness-105 ${
                    formType === 'income' ? 'bg-[#0B7A43]' : 'bg-[#F97316]'
                  }`}
                >
                  {strings.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={strings.deleteLabel}
        message={
          deleteTarget
            ? `Delete "${deleteTarget.partyOrItem}" (${formatCurrency(deleteTarget.amount)})?`
            : ''
        }
        confirmLabel={strings.deleteLabel}
        cancelLabel={strings.cancel}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteEntry(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
