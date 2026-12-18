import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Coins,
  Pencil,
  PlusCircle,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { ApnaBottomBrandingFooter } from '../components/ApnaBottomBrandingFooter';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AmountInput, DateDdmmyyyyInput } from '../components/FormattedInputs';
import { AppStrings } from '../i18n/appStrings';
import {
  BusinessAnswers,
  BusinessEntry,
  BusinessQuestionKey,
  BusinessToolType,
  LoanRepayment,
} from '../types/apna';
import {
  BUSINESS_QUESTION_KEYS,
  BusinessPeriodFilter,
  calculateBusinessSummary,
  getBusinessEntryIsoDate,
  getBusinessEntryPrimaryAmount,
  getLoanRemainingForEntry,
  isAmountQuestion,
  isDateInPeriod,
  isDateQuestion,
  isPaymentMethodQuestion,
  matchesBusinessSearch,
  parseBusinessAmount,
} from '../utils/businessCalculations';
import { formatDisplayDate, getTodayIso } from '../utils/calculations';
import {
  formatCurrency,
  formatSignedCurrency,
  getCurrencyPrefix,
  withActiveCurrencyLabel,
} from '../utils/currency';
import {
  parseSignedBusinessAmount,
} from '../utils/businessCalculations';
import {
  AMOUNT_LIMIT_EXCEEDED_ERROR,
  ddmmyyyyToIso,
  formatAmountWithCommas,
  isoToDdmmyyyy,
  isWithinFinancialLimit,
  isWithinSignedFinancialLimit,
  MAX_FINANCIAL_LIMIT,
  parseAmountInput,
  roundFinancialAmount,
  TOTAL_LIMIT_EXCEEDED_ERROR,
} from '../utils/numberAndDate';
import type { ActionResult } from './GoalDetailAndCreateScreens';

interface BusinessScreenProps {
  entries: BusinessEntry[];
  repayments: LoanRepayment[];
  strings: AppStrings;
  onSaveEntry: (payload: {
    id?: string;
    tool: BusinessToolType;
    answers: BusinessAnswers;
  }) => ActionResult | void;
  onDeleteEntry: (entryId: string) => void;
  onAddRepayment: (payload: {
    loanEntryId: string;
    direction: 'IN_FROM_BORROWER' | 'OUT_TO_LENDER';
    partyName: string;
    amount: number;
    date: string;
    method?: string;
    notes?: string;
  }) => ActionResult | void;
  onDeleteRepayment: (repaymentId: string) => void;
}

const TOOL_ORDER: BusinessToolType[] = [
  'earning',
  'expense',
  'profit',
  'loan_given',
  'loan_taken',
  'cash_in_hand',
];

function getToolIcon(tool: BusinessToolType) {
  switch (tool) {
    case 'earning':
      return TrendingUp;
    case 'expense':
      return TrendingDown;
    case 'profit':
      return Coins;
    case 'loan_given':
      return ArrowUpRight;
    case 'loan_taken':
      return ArrowDownLeft;
    case 'cash_in_hand':
      return Banknote;
  }
}

export const BusinessScreen: React.FC<BusinessScreenProps> = ({
  entries,
  repayments,
  strings,
  onSaveEntry,
  onDeleteEntry,
  onAddRepayment,
  onDeleteRepayment,
}) => {
  const [period, setPeriod] = useState<BusinessPeriodFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [toolFilter, setToolFilter] = useState<BusinessToolType | 'ALL'>('ALL');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Entry Modal state
  const [modalTool, setModalTool] = useState<BusinessToolType | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | undefined>(undefined);
  const [addMoreMode, setAddMoreMode] = useState(false);
  const [answers, setAnswers] = useState<BusinessAnswers>({});
  const [profitManualQ4, setProfitManualQ4] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Loan Repayment Modal state
  const [repayingLoanEntry, setRepayingLoanEntry] = useState<BusinessEntry | null>(null);
  const [repayAmountStr, setRepayAmountStr] = useState('');
  const [repayDateStr, setRepayDateStr] = useState(isoToDdmmyyyy(getTodayIso()));
  const [repayMethod, setRepayMethod] = useState('');
  const [repayNotes, setRepayNotes] = useState('');
  const [repayError, setRepayError] = useState<string | null>(null);

  // Delete confirmation
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);

  const summary = useMemo(
    () => calculateBusinessSummary(entries, repayments, period),
    [entries, repayments, period]
  );

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (toolFilter !== 'ALL' && entry.tool !== toolFilter) return false;
      const isoDate = getBusinessEntryIsoDate(entry);
      if (entry.tool !== 'cash_in_hand' && !isDateInPeriod(isoDate, period)) {
        return false;
      }
      return matchesBusinessSearch(entry, searchQuery);
    });
  }, [entries, toolFilter, period, searchQuery]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const openNewToolModal = (tool: BusinessToolType) => {
    setModalTool(tool);
    setEditingEntryId(undefined);
    setAddMoreMode(false);
    setAnswers({});
    setProfitManualQ4(false);
    setFormError(null);
  };

  const openEditToolModal = (entry: BusinessEntry, isAddMore: boolean) => {
    setModalTool(entry.tool);
    setEditingEntryId(entry.id);
    setAddMoreMode(isAddMore);
    setAnswers({ ...entry.answers });
    setProfitManualQ4(Boolean(entry.answers.q4 && entry.answers.q4.trim() !== ''));
    setFormError(null);
  };

  const updateAnswer = (key: BusinessQuestionKey, value: string) => {
    setAnswers((prev) => {
      const next: BusinessAnswers = { ...prev, [key]: value };
      // Live profit calculation for Profit tool when Received (q2) or Spent (q3) changes
      if (modalTool === 'profit') {
        if (key === 'q4') {
          setProfitManualQ4(value.trim() !== '');
        } else if ((key === 'q2' || key === 'q3') && !profitManualQ4) {
          const hasQ2 = (next.q2 ?? '').trim() !== '';
          const hasQ3 = (next.q3 ?? '').trim() !== '';
          if (hasQ2 || hasQ3) {
            const received = parseBusinessAmount(next.q2);
            const spent = parseBusinessAmount(next.q3);
            next.q4 = formatAmountWithCommas(roundFinancialAmount(received - spent));
          } else {
            next.q4 = '';
          }
        }
      }
      return next;
    });
  };

  const handleSubmitEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalTool) return;
    setFormError(null);

    // Partial Entry Saving System:
    // Keep only non-empty answers; ignore unanswered questions; allow saving with >= 1 answer
    const cleanedAnswers: BusinessAnswers = {};
    for (const k of BUSINESS_QUESTION_KEYS) {
      const raw = answers[k];
      if (typeof raw === 'string' && raw.trim() !== '') {
        cleanedAnswers[k] = raw.trim();
      }
    }

    if (Object.keys(cleanedAnswers).length === 0) {
      setFormError(strings.businessNeedOneAnswerError);
      return;
    }

    for (const k of BUSINESS_QUESTION_KEYS) {
      const val = cleanedAnswers[k];
      if (!val || !isAmountQuestion(modalTool, k)) continue;
      if (modalTool === 'profit' && k === 'q4') {
        const signed = parseSignedBusinessAmount(val);
        if (!isWithinSignedFinancialLimit(signed)) {
          setFormError(AMOUNT_LIMIT_EXCEEDED_ERROR);
          return;
        }
      } else {
        const parsed = parseAmountInput(val);
        if (parsed === null || !isWithinFinancialLimit(parsed)) {
          setFormError(AMOUNT_LIMIT_EXCEEDED_ERROR);
          return;
        }
      }
    }

    if (modalTool === 'cash_in_hand' && liveCashTotal > MAX_FINANCIAL_LIMIT) {
      setFormError(TOTAL_LIMIT_EXCEEDED_ERROR);
      return;
    }

    const res = onSaveEntry({
      id: editingEntryId,
      tool: modalTool,
      answers: cleanedAnswers,
    });
    if (res && !res.ok) {
      setFormError(res.error);
      return;
    }
    setModalTool(null);
    setEditingEntryId(undefined);
    showToast(strings.businessEntrySavedMsg);
  };

  const handleOpenRepaymentModal = (entry: BusinessEntry) => {
    setRepayingLoanEntry(entry);
    setRepayAmountStr('');
    setRepayDateStr(isoToDdmmyyyy(getTodayIso()));
    setRepayMethod(strings.businessPaymentCash);
    setRepayNotes('');
    setRepayError(null);
  };

  const handleSubmitRepayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repayingLoanEntry) return;
    setRepayError(null);
    const amount = parseAmountInput(repayAmountStr);
    if (amount === null || amount <= 0) {
      setRepayError(strings.invalidAmountError);
      return;
    }
    if (!isWithinFinancialLimit(amount)) {
      setRepayError(AMOUNT_LIMIT_EXCEEDED_ERROR);
      return;
    }
    const dateInput = repayDateStr.trim() ? repayDateStr : isoToDdmmyyyy(getTodayIso());
    const validIso = ddmmyyyyToIso(dateInput);
    if (!validIso) {
      setRepayError(strings.invalidDateError);
      return;
    }
    const res = onAddRepayment({
      loanEntryId: repayingLoanEntry.id,
      direction:
        repayingLoanEntry.tool === 'loan_given' ? 'IN_FROM_BORROWER' : 'OUT_TO_LENDER',
      partyName: repayingLoanEntry.answers.q1 || strings.businessTools[repayingLoanEntry.tool].title,
      amount,
      date: validIso,
      method: repayMethod.trim() || undefined,
      notes: repayNotes.trim() || undefined,
    });
    if (res && !res.ok) {
      setRepayError(res.error);
      return;
    }
    setRepayingLoanEntry(null);
    showToast(strings.businessRepaymentSavedMsg);
  };

  const liveCashTotal = useMemo(() => {
    if (modalTool !== 'cash_in_hand') return 0;
    return roundFinancialAmount(
      BUSINESS_QUESTION_KEYS.reduce((sum, k) => sum + parseBusinessAmount(answers[k]), 0)
    );
  }, [modalTool, answers]);

  const paymentOptions = [
    strings.businessPaymentCash,
    strings.businessPaymentBank,
    strings.businessPaymentEasyPaisa,
    strings.businessPaymentJazzCash,
  ];

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <section className="border border-emerald-700/20 bg-gradient-to-br from-[#0B7A43] via-[#0D874B] to-[#086236] p-4 text-white shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold tracking-tight">{strings.businessTitle}</h2>
            <p className="mt-0.5 text-xs font-medium text-emerald-100">{strings.businessSub}</p>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-white/15 text-white">
            <Briefcase className="h-5 w-5" />
          </span>
        </div>

        {/* Period Filter Switcher */}
        <div className="mt-3 grid grid-cols-4 gap-1.5 bg-black/15 p-1">
          {(
            [
              { key: 'ALL', label: strings.businessPeriodAll },
              { key: 'DAILY', label: strings.businessPeriodDaily },
              { key: 'WEEKLY', label: strings.businessPeriodWeekly },
              { key: 'MONTHLY', label: strings.businessPeriodMonthly },
            ] as const
          ).map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriod(p.key)}
              className={`min-h-[34px] text-[11px] font-bold transition-colors ${
                period === p.key
                  ? 'bg-white text-[#0B7A43]'
                  : 'text-emerald-100 hover:bg-white/10'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>

      {feedback && (
        <div className="flex items-center gap-2 border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0B7A43]" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Financial Summary Cards */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <div className="min-w-0 border border-emerald-200 bg-white p-3">
          <p className="text-[11px] font-bold text-zinc-500">{strings.businessSummaryIncome}</p>
          <p dir="ltr" className="break-words tabular-nums mt-1 text-sm font-extrabold leading-tight text-[#0B7A43] sm:text-base">
            {formatCurrency(summary.totalIncome)}
          </p>
        </div>

        <div className="min-w-0 border border-orange-200 bg-white p-3">
          <p className="text-[11px] font-bold text-zinc-500">{strings.businessSummaryExpense}</p>
          <p dir="ltr" className="break-words tabular-nums mt-1 text-sm font-extrabold leading-tight text-[#F97316] sm:text-base">
            {formatCurrency(summary.totalExpenses)}
          </p>
        </div>

        <div
          className={`min-w-0 border p-3 ${
            summary.netProfit >= 0
              ? 'border-emerald-200 bg-[#E8F5E9]'
              : 'border-red-200 bg-red-50'
          }`}
        >
          <p
            className={`text-[11px] font-bold ${
              summary.netProfit >= 0 ? 'text-emerald-900' : 'text-red-800'
            }`}
          >
            {summary.netProfit < 0 ? 'Net Loss' : strings.businessSummaryProfit}
          </p>
          <p
            dir="ltr"
            className={`break-words tabular-nums mt-1 text-sm font-extrabold leading-tight sm:text-base ${
              summary.netProfit >= 0 ? 'text-emerald-900' : 'text-red-700'
            }`}
          >
            {formatSignedCurrency(summary.netProfit)}
          </p>
          {summary.loggedProfitTotal !== 0 && (
            <p
              dir="ltr"
              className={`break-words tabular-nums mt-0.5 text-[10px] font-semibold ${
                summary.netProfit >= 0 ? 'text-emerald-800' : 'text-red-700'
              }`}
            >
              {strings.businessSummaryProfitLogs}: {formatSignedCurrency(summary.loggedProfitTotal)}
            </p>
          )}
        </div>

        <div className="min-w-0 border border-emerald-200 bg-white p-3">
          <p className="text-[11px] font-bold text-zinc-500">{strings.businessSummaryBalance}</p>
          <p
            dir="ltr"
            className={`break-words tabular-nums mt-1 text-sm font-extrabold leading-tight sm:text-base ${
              summary.currentBalance < 0 ? 'text-red-700' : 'text-zinc-950'
            }`}
          >
            {formatSignedCurrency(summary.currentBalance)}
          </p>
          {summary.openingBalance > 0 && (
            <p dir="ltr" className="break-words tabular-nums mt-0.5 text-[10px] font-medium text-zinc-500">
              Opening: {formatCurrency(summary.openingBalance)}
            </p>
          )}
          {summary.currentBalance < 0 && (
            <p className="mt-0.5 text-[10px] font-semibold text-red-600">
              Isolated inside Business
            </p>
          )}
        </div>

        <div className="min-w-0 border border-emerald-200 bg-white p-3">
          <p className="text-[11px] font-bold text-zinc-500">{strings.businessSummaryLoanGiven}</p>
          <p dir="ltr" className="break-words tabular-nums mt-1 text-sm font-extrabold leading-tight text-emerald-800 sm:text-base">
            {formatCurrency(summary.loansGivenOutstanding)}
          </p>
        </div>

        <div className="min-w-0 border border-orange-200 bg-white p-3">
          <p className="text-[11px] font-bold text-zinc-500">{strings.businessSummaryLoanTaken}</p>
          <p dir="ltr" className="break-words tabular-nums mt-1 text-sm font-extrabold leading-tight text-amber-700 sm:text-base">
            {formatCurrency(summary.loansTakenOutstanding)}
          </p>
        </div>
      </section>

      {/* 6 Business Tools: Two Columns, Four-Sided Rectangular Boxes (rounded-none), Equal Dimensions */}
      <section className="grid grid-cols-2 gap-3 auto-rows-fr">
        {TOOL_ORDER.map((toolKey) => {
          const Icon = getToolIcon(toolKey);
          const meta = strings.businessTools[toolKey];
          return (
            <button
              key={toolKey}
              type="button"
              onClick={() => openNewToolModal(toolKey)}
              className="flex h-full min-h-[104px] flex-col justify-between rounded-none border border-emerald-700/25 bg-white p-3.5 text-start shadow-2xs transition-colors hover:border-[#0B7A43] hover:bg-[#E8F5E9]/45 active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none bg-[#E8F5E9] text-[#0B7A43]">
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <PlusCircle className="h-4 w-4 shrink-0 text-[#FF8C42]" />
              </div>

              <div className="mt-2 min-w-0">
                <h3 className="text-xs font-extrabold leading-snug text-zinc-950 sm:text-sm">
                  {meta.title}
                </h3>
                <p className="mt-0.5 line-clamp-2 text-[10px] font-medium text-zinc-500 sm:text-[11px]">
                  {meta.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Previous Entries Search, Filter & List */}
      <section className="border border-emerald-100 bg-white p-4 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4.5 w-4.5 text-[#0B7A43]" />
            <h3 className="text-sm font-extrabold text-zinc-950">
              {strings.businessHistoryTitle} (<span dir="ltr">{filteredEntries.length}</span>)
            </h3>
          </div>
          <select
            value={toolFilter}
            onChange={(e) => setToolFilter(e.target.value as BusinessToolType | 'ALL')}
            className="min-h-[38px] border border-emerald-200 bg-[#FFF8F0]/60 px-2.5 text-xs font-bold text-zinc-800"
          >
            <option value="ALL">{strings.businessPeriodAll}</option>
            {TOOL_ORDER.map((t) => (
              <option key={t} value={t}>
                {strings.businessTools[t].title}
              </option>
            ))}
          </select>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={strings.businessSearchPlaceholder}
            className="min-h-[42px] w-full border border-zinc-200 bg-[#FFF8F0]/40 ps-9 pe-3 text-xs font-semibold text-zinc-900 focus:border-[#0B7A43] focus:outline-none"
          />
        </div>

        {filteredEntries.length === 0 ? (
          <p className="py-4 text-center text-xs font-medium text-zinc-500">
            {strings.businessNoEntriesMsg}
          </p>
        ) : (
          <div className="divide-y divide-zinc-100">
            {filteredEntries.map((entry) => {
              const toolMeta = strings.businessTools[entry.tool];
              const qSet = strings.businessQuestions[entry.tool];
              const primaryAmt = getBusinessEntryPrimaryAmount(entry);
              const answeredKeys = BUSINESS_QUESTION_KEYS.filter(
                (k) => typeof entry.answers[k] === 'string' && entry.answers[k]!.trim() !== ''
              );
              const unansweredCount = BUSINESS_QUESTION_KEYS.length - answeredKeys.length;
              const isLoan = entry.tool === 'loan_given' || entry.tool === 'loan_taken';
              const loanStatus = isLoan ? getLoanRemainingForEntry(entry, repayments) : null;
              const entryRepayments = isLoan
                ? repayments.filter((r) => r.loanEntryId === entry.id)
                : [];

              return (
                <article key={entry.id} className="py-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-block bg-[#E8F5E9] px-2 py-0.5 text-[10px] font-extrabold text-[#0B7A43]">
                        {toolMeta.title}
                      </span>
                      <p dir="ltr" className="mt-1 text-[11px] font-medium text-zinc-500">
                        {strings.businessAutoSavedLabel}: {formatDisplayDate(entry.autoDate)} ·{' '}
                        {new Date(entry.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>

                    {primaryAmt !== 0 && (
                      <span
                        dir="ltr"
                        className={`tabular-nums shrink-0 text-sm font-extrabold ${
                          entry.tool === 'expense' || entry.tool === 'loan_taken' || primaryAmt < 0
                            ? 'text-[#F97316]'
                            : 'text-[#0B7A43]'
                        }`}
                      >
                        {entry.tool === 'profit'
                          ? formatSignedCurrency(primaryAmt)
                          : formatCurrency(primaryAmt)}
                      </span>
                    )}
                  </div>

                  {/* Display ONLY Answered Fields (Partial Entry Saving System) */}
                  <div className="grid gap-1.5 bg-[#FFF8F0]/70 p-2.5 sm:grid-cols-2">
                    {answeredKeys.map((qKey) => (
                      <div key={qKey} className="text-xs">
                        <span className="font-bold text-zinc-500">{qSet[qKey]}: </span>
                        <span className="font-bold text-zinc-900 break-words">
                          {entry.answers[qKey]}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Separate Loan Repayment Tracking */}
                  {loanStatus && (
                    <div className="border border-emerald-100 bg-emerald-50/40 p-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span dir="ltr" className="tabular-nums font-bold text-zinc-700">
                          {strings.businessRepaidLabel}: {formatCurrency(loanStatus.repaid)}
                        </span>
                        <span dir="ltr" className="tabular-nums font-extrabold text-[#0B7A43]">
                          {strings.businessRemainingLoanLabel}: {formatCurrency(loanStatus.remaining)}
                        </span>
                      </div>

                      {entryRepayments.length > 0 && (
                        <div className="space-y-1 border-t border-emerald-100 pt-1.5">
                          {entryRepayments.map((rep) => (
                            <div
                              key={rep.id}
                              className="flex items-center justify-between gap-2 text-[11px] text-zinc-700"
                            >
                              <span>
                                <span dir="ltr">{formatDisplayDate(rep.date)}</span>
                                {rep.method ? ` · ${rep.method}` : ''}
                                {rep.notes ? ` · ${rep.notes}` : ''}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span dir="ltr" className="tabular-nums font-bold text-emerald-800">
                                  {formatCurrency(rep.amount)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onDeleteRepayment(rep.id)}
                                  className="text-red-500 hover:text-red-700"
                                  aria-label={strings.deleteLabel}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Entry Action Buttons: Edit, Add More Information, Loan Repayment, Delete */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => openEditToolModal(entry, false)}
                      className="inline-flex min-h-[34px] items-center gap-1 border border-emerald-200 bg-white px-2.5 text-[11px] font-bold text-[#0B7A43] hover:bg-emerald-50"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>{strings.editLabel}</span>
                    </button>

                    {unansweredCount > 0 && (
                      <button
                        type="button"
                        onClick={() => openEditToolModal(entry, true)}
                        className="inline-flex min-h-[34px] items-center gap-1 border border-orange-200 bg-[#FFF8F0] px-2.5 text-[11px] font-bold text-[#F97316] hover:bg-orange-50"
                      >
                        <PlusCircle className="h-3 w-3" />
                        <span>{strings.businessAddMoreInfoBtn}</span>
                      </button>
                    )}

                    {isLoan && (
                      <button
                        type="button"
                        onClick={() => handleOpenRepaymentModal(entry)}
                        className="inline-flex min-h-[34px] items-center gap-1 bg-[#0B7A43] px-2.5 text-[11px] font-bold text-white hover:brightness-105"
                      >
                        <Wallet className="h-3 w-3" />
                        <span>{strings.businessRecordRepaymentBtn}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeletingEntryId(entry.id)}
                      className="ms-auto inline-flex min-h-[34px] items-center gap-1 border border-red-200 bg-white px-2.5 text-[11px] font-bold text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>{strings.deleteLabel}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 6-Question Business Tool Modal (All Questions Optional; Partial Saving Allowed) */}
      {modalTool && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setModalTool(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmitEntry}
            className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden bg-white shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#0B7A43] to-[#0E8F4E] px-4 py-3.5 text-white">
              <div className="min-w-0">
                <h3 className="truncate text-base font-extrabold">
                  {strings.businessTools[modalTool].title}
                </h3>
                <p className="text-[11px] text-emerald-100">{strings.businessPartialHint}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalTool(null)}
                aria-label={strings.close}
                className="flex h-9 w-9 shrink-0 items-center justify-center bg-white/15 text-white hover:bg-white/25"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Modal Questions Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {formError && (
                <div className="border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
                  {formError}
                </div>
              )}

              {modalTool === 'cash_in_hand' && (
                <div className="flex items-center justify-between border border-emerald-200 bg-[#E8F5E9] px-3.5 py-2.5">
                  <span className="text-xs font-bold text-emerald-950">
                    {strings.businessLiveWalletTotalLabel}
                  </span>
                  <span dir="ltr" className="tabular-nums text-base font-extrabold text-[#0B7A43]">
                    {formatCurrency(liveCashTotal)}
                  </span>
                </div>
              )}

              {BUSINESS_QUESTION_KEYS.map((qKey, index) => {
                const label = strings.businessQuestions[modalTool][qKey];
                const val = answers[qKey] ?? '';
                const isAmount = isAmountQuestion(modalTool, qKey);
                const isDate = isDateQuestion(modalTool, qKey);
                const isPayment = isPaymentMethodQuestion(modalTool, qKey);
                const highlightMissing = addMoreMode && val.trim() === '';

                return (
                  <div
                    key={qKey}
                    className={`p-2.5 border ${
                      highlightMissing
                        ? 'border-emerald-400 bg-emerald-50/35'
                        : 'border-zinc-200 bg-[#FFF8F0]/35'
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label className="text-xs font-extrabold text-zinc-900">
                        {index + 1}. {label}
                      </label>
                      <span className="text-[10px] font-semibold text-zinc-400">
                        {strings.businessOptionalLabel}
                      </span>
                    </div>

                    {isAmount ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-[#0B7A43]">{getCurrencyPrefix()}</span>
                        <AmountInput
                          value={val}
                          onChange={(next) => updateAnswer(qKey, next)}
                          placeholder="0"
                          className="min-h-[42px] w-full border border-zinc-200 bg-white px-3 text-sm font-extrabold text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
                        />
                      </div>
                    ) : isDate ? (
                      <div className="flex items-center gap-2">
                        <DateDdmmyyyyInput
                          value={val}
                          onChange={(next) => updateAnswer(qKey, next)}
                          className="min-h-[42px] flex-1 border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => updateAnswer(qKey, isoToDdmmyyyy(getTodayIso()))}
                          className="min-h-[42px] shrink-0 border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-bold text-[#0B7A43] hover:bg-emerald-100"
                        >
                          {strings.businessTodayChip}
                        </button>
                      </div>
                    ) : isPayment ? (
                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          {paymentOptions.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => updateAnswer(qKey, opt)}
                              className={`min-h-[32px] border px-2.5 text-[11px] font-bold transition-colors ${
                                val.trim() === opt
                                  ? 'border-[#0B7A43] bg-[#0B7A43] text-white'
                                  : 'border-zinc-200 bg-white text-zinc-700 hover:bg-emerald-50'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => updateAnswer(qKey, e.target.value)}
                          placeholder="..."
                          className="min-h-[40px] w-full border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
                        />
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => updateAnswer(qKey, e.target.value)}
                        placeholder="..."
                        className="min-h-[42px] w-full border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-950 focus:border-[#0B7A43] focus:outline-none"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="flex gap-2.5 border-t border-zinc-100 bg-white p-3.5">
              <button
                type="button"
                onClick={() => setModalTool(null)}
                className="min-h-[46px] border border-zinc-200 bg-white px-4 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
              >
                {strings.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[46px] flex-1 bg-gradient-to-r from-[#0B7A43] to-[#0E8F4E] px-5 text-sm font-extrabold text-white shadow-sm hover:brightness-105"
              >
                {editingEntryId ? strings.businessUpdateEntryBtn : strings.businessSaveEntryBtn}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Loan Repayment Modal */}
      {repayingLoanEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setRepayingLoanEntry(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmitRepayment}
            className="w-full max-w-md space-y-3.5 bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-extrabold text-zinc-950">
              {strings.businessRecordRepaymentBtn}
            </h3>
            <p className="text-xs font-semibold text-zinc-600">
              {repayingLoanEntry.answers.q1 || strings.businessTools[repayingLoanEntry.tool].title}
            </p>

            {repayError && (
              <div className="bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                {repayError}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold text-zinc-700">
                {withActiveCurrencyLabel(strings.businessRepaymentAmountLabel)}
              </label>
              <AmountInput
                value={repayAmountStr}
                onChange={setRepayAmountStr}
                placeholder="1,000"
                className="min-h-[44px] w-full border border-zinc-200 px-3 text-base font-extrabold"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-zinc-700">
                {strings.dateField}
              </label>
              <DateDdmmyyyyInput
                value={repayDateStr}
                onChange={setRepayDateStr}
                className="min-h-[44px] w-full border border-zinc-200 px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-zinc-700">
                {strings.noteOptionalField}
              </label>
              <input
                type="text"
                value={repayNotes}
                onChange={(e) => setRepayNotes(e.target.value)}
                placeholder="..."
                className="min-h-[42px] w-full border border-zinc-200 px-3 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRepayingLoanEntry(null)}
                className="min-h-[42px] border border-zinc-200 px-4 text-xs font-bold"
              >
                {strings.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[42px] bg-[#0B7A43] px-5 text-xs font-extrabold text-white"
              >
                {strings.save}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingEntryId)}
        title={strings.businessDeleteConfirmTitle}
        message={strings.businessDeleteConfirmMsg}
        confirmLabel={strings.deleteLabel}
        cancelLabel={strings.cancel}
        onConfirm={() => {
          if (deletingEntryId) onDeleteEntry(deletingEntryId);
          setDeletingEntryId(null);
        }}
        onCancel={() => setDeletingEntryId(null)}
      />

      <ApnaBottomBrandingFooter sharpCorners={true} />
    </div>
  );
};
