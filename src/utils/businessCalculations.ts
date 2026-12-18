import {
  BusinessEntry,
  BusinessQuestionKey,
  BusinessToolType,
  LoanRepayment,
} from '../types/apna';
import { getTodayIso } from './calculations';
import {
  capFinancialAmount,
  ddmmyyyyToIso,
  normalizeDigits,
  parseAmountInput,
} from './numberAndDate';

export type BusinessPeriodFilter = 'ALL' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface BusinessFinancialSummary {
  openingBalance: number;
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
  lossAmount: number;
  loggedProfitTotal: number;
  loansGivenGross: number;
  loansGivenRepaid: number;
  loansGivenOutstanding: number;
  loansTakenGross: number;
  loansTakenRepaid: number;
  loansTakenOutstanding: number;
  latestCashInHandTotal: number;
  currentBalance: number;
}

/**
 * Extracts the effective ISO YYYY-MM-DD date of a business entry,
 * checking its answered date question first and falling back to autoDate.
 */
export function getBusinessEntryIsoDate(entry: BusinessEntry): string {
  let rawDate: string | undefined;
  if (entry.tool === 'earning' || entry.tool === 'expense') {
    rawDate = entry.answers.q4;
  } else if (entry.tool === 'profit') {
    rawDate = entry.answers.q5;
  } else if (entry.tool === 'loan_given' || entry.tool === 'loan_taken') {
    rawDate = entry.answers.q3;
  }
  if (rawDate) {
    const parsed = ddmmyyyyToIso(rawDate);
    if (parsed) return parsed;
  }
  return entry.autoDate || getTodayIso();
}

function parseIsoUtcMs(isoDate: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const utc = Date.UTC(y, m - 1, d);
  return Number.isFinite(utc) ? utc : null;
}

export function isDateInPeriod(isoDate: string, period: BusinessPeriodFilter, todayIso = getTodayIso()): boolean {
  if (period === 'ALL') return true;
  if (period === 'DAILY') return isoDate === todayIso;
  if (period === 'MONTHLY') return isoDate.slice(0, 7) === todayIso.slice(0, 7);
  if (period === 'YEARLY') return isoDate.slice(0, 4) === todayIso.slice(0, 4);
  // WEEKLY: last 7 days inclusive (DST-safe UTC calculation)
  const dUtc = parseIsoUtcMs(isoDate);
  const tUtc = parseIsoUtcMs(todayIso);
  if (dUtc === null || tUtc === null) return false;
  const diffDays = Math.floor((tUtc - dUtc) / 86_400_000);
  return diffDays >= 0 && diffDays < 7;
}

export function parseBusinessAmount(raw?: string): number {
  if (!raw) return 0;
  const parsed = parseAmountInput(raw);
  return parsed !== null && parsed >= 0 ? parsed : 0;
}

export function parseSignedBusinessAmount(raw?: string): number {
  if (!raw) return 0;
  const trimmed = normalizeDigits(raw).replace(/[,\s]/g, '').trim();
  if (!trimmed) return 0;
  const isNegative = trimmed.startsWith('-');
  const unsigned = isNegative ? trimmed.slice(1) : trimmed;
  const parsed = parseAmountInput(unsigned);
  if (parsed === null) return 0;
  return isNegative ? -parsed : parsed;
}

/**
 * Returns the primary numeric amount associated with an entry (for display & search).
 */
export function getBusinessEntryPrimaryAmount(entry: BusinessEntry): number {
  const a = entry.answers;
  switch (entry.tool) {
    case 'earning':
    case 'expense':
      return parseBusinessAmount(a.q3);
    case 'profit': {
      if (a.q4 && a.q4.trim() !== '') return parseSignedBusinessAmount(a.q4);
      const received = parseBusinessAmount(a.q2);
      const spent = parseBusinessAmount(a.q3);
      return received - spent;
    }
    case 'loan_given':
    case 'loan_taken':
      return parseBusinessAmount(a.q2);
    case 'cash_in_hand':
      return (
        parseBusinessAmount(a.q1) +
        parseBusinessAmount(a.q2) +
        parseBusinessAmount(a.q3) +
        parseBusinessAmount(a.q4) +
        parseBusinessAmount(a.q5) +
        parseBusinessAmount(a.q6)
      );
  }
}

export function getBusinessEntryPartyOrTitle(entry: BusinessEntry): string {
  const a = entry.answers;
  switch (entry.tool) {
    case 'earning':
      return a.q2 || a.q1 || a.q6 || '';
    case 'expense':
      return a.q2 || a.q1 || a.q6 || '';
    case 'profit':
      return a.q1 || a.q6 || '';
    case 'loan_given':
    case 'loan_taken':
      return a.q1 || a.q6 || '';
    case 'cash_in_hand':
      return '';
  }
}

/**
 * Pure, double-count-free independent Business accounting engine:
 * - Total Business Income = sum of Today's Earning (earning.q3) in period
 * - Total Business Expenses = sum of Today's Expense (expense.q3) in period
 * - Business Opening Balance = latest chronological cash_in_hand snapshot in period (0 if none)
 * - Net Business Profit/Loss = Total Business Income - Total Business Expenses
 * - Current Business Balance:
 *     If a cash_in_hand snapshot exists in period:
 *       latest cash_in_hand + earnings recorded AFTER that snapshot - expenses recorded AFTER that snapshot
 *       (prevents double-counting earnings/expenses already included in physical Cash in Hand!)
 *     If no cash_in_hand snapshot exists in period:
 *       Total Business Income - Total Business Expenses
 * - Borrowed money (loan_taken) is NEVER treated as income or profit
 * - Profit tool entries (profit) are tracked separately in loggedProfitTotal without duplicating earning/expense
 * - Loan repayments are subtracted from outstanding loan balances separately without distorting business profit/balance
 */
export function calculateBusinessSummary(
  entries: BusinessEntry[],
  repayments: LoanRepayment[],
  period: BusinessPeriodFilter = 'ALL',
  todayIso = getTodayIso()
): BusinessFinancialSummary {
  let totalIncome = 0;
  let totalExpenses = 0;
  let loggedProfitTotal = 0;
  let loansGivenGross = 0;
  let loansTakenGross = 0;

  let hasCashSnapshot = false;
  let latestCashInHandTotal = 0;
  let latestCashIsoDate = '';
  let latestCashAnchorTime = -1;

  const periodFlows: Array<{
    tool: 'earning' | 'expense';
    amount: number;
    isoDate: string;
    createdAt: number;
  }> = [];

  const seenEntryIds = new Set<string>();
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string' || !entry.id.trim()) continue;
    if (seenEntryIds.has(entry.id)) continue;
    seenEntryIds.add(entry.id);
    const isoDate = getBusinessEntryIsoDate(entry);
    const inPeriod = isDateInPeriod(isoDate, period, todayIso);

    if (!inPeriod) continue;

    if (entry.tool === 'cash_in_hand') {
      const anchorTime = Math.max(entry.createdAt || 0, entry.updatedAt || 0);
      const isLaterSnapshot =
        !hasCashSnapshot ||
        isoDate > latestCashIsoDate ||
        (isoDate === latestCashIsoDate && anchorTime >= latestCashAnchorTime);

      if (isLaterSnapshot) {
        hasCashSnapshot = true;
        latestCashIsoDate = isoDate;
        latestCashAnchorTime = anchorTime;
        latestCashInHandTotal = getBusinessEntryPrimaryAmount(entry);
      }
      continue;
    }

    switch (entry.tool) {
      case 'earning': {
        const amt = parseBusinessAmount(entry.answers.q3);
        totalIncome += amt;
        periodFlows.push({
          tool: 'earning',
          amount: amt,
          isoDate,
          createdAt: entry.createdAt || 0,
        });
        break;
      }
      case 'expense': {
        const amt = parseBusinessAmount(entry.answers.q3);
        totalExpenses += amt;
        periodFlows.push({
          tool: 'expense',
          amount: amt,
          isoDate,
          createdAt: entry.createdAt || 0,
        });
        break;
      }
      case 'profit': {
        const hasExplicit = Boolean(entry.answers.q4 && entry.answers.q4.trim() !== '');
        const profitVal = hasExplicit
          ? parseSignedBusinessAmount(entry.answers.q4)
          : parseBusinessAmount(entry.answers.q2) - parseBusinessAmount(entry.answers.q3);
        loggedProfitTotal += profitVal;
        break;
      }
      case 'loan_given':
        loansGivenGross += parseBusinessAmount(entry.answers.q2);
        break;
      case 'loan_taken':
        loansTakenGross += parseBusinessAmount(entry.answers.q2);
        break;
    }
  }

  let postSnapshotIncome = 0;
  let postSnapshotExpenses = 0;
  if (hasCashSnapshot) {
    for (const flow of periodFlows) {
      const isAfterCashSnapshot =
        flow.isoDate > latestCashIsoDate ||
        (flow.isoDate === latestCashIsoDate && flow.createdAt > latestCashAnchorTime);
      if (!isAfterCashSnapshot) continue;
      if (flow.tool === 'earning') {
        postSnapshotIncome += flow.amount;
      } else {
        postSnapshotExpenses += flow.amount;
      }
    }
  }

  let loansGivenRepaid = 0;
  let loansTakenRepaid = 0;
  const seenRepaymentIds = new Set<string>();
  for (const rep of repayments) {
    if (!rep || typeof rep.id !== 'string' || !rep.id.trim()) continue;
    if (seenRepaymentIds.has(rep.id)) continue;
    seenRepaymentIds.add(rep.id);
    if (!isDateInPeriod(rep.date, period, todayIso)) continue;
    const amt = Number.isFinite(rep.amount) ? Math.max(0, rep.amount) : 0;
    if (rep.direction === 'IN_FROM_BORROWER') {
      loansGivenRepaid += amt;
    } else if (rep.direction === 'OUT_TO_LENDER') {
      loansTakenRepaid += amt;
    }
  }

  const openingBalance = hasCashSnapshot ? capFinancialAmount(latestCashInHandTotal) : 0;
  const roundedIncome = capFinancialAmount(totalIncome);
  const roundedExpenses = capFinancialAmount(totalExpenses);
  const roundedLoansGivenGross = capFinancialAmount(loansGivenGross);
  const roundedLoansGivenRepaid = capFinancialAmount(loansGivenRepaid);
  const roundedLoansTakenGross = capFinancialAmount(loansTakenGross);
  const roundedLoansTakenRepaid = capFinancialAmount(loansTakenRepaid);
  const loansGivenOutstanding = capFinancialAmount(roundedLoansGivenGross - roundedLoansGivenRepaid);
  const loansTakenOutstanding = capFinancialAmount(roundedLoansTakenGross - roundedLoansTakenRepaid);
  const netProfit = capFinancialAmount(roundedIncome - roundedExpenses, true);
  const lossAmount = netProfit < 0 ? capFinancialAmount(Math.abs(netProfit)) : 0;
  const currentBalance = hasCashSnapshot
    ? capFinancialAmount(openingBalance + postSnapshotIncome - postSnapshotExpenses, true)
    : netProfit;

  return {
    openingBalance,
    totalIncome: roundedIncome,
    totalExpenses: roundedExpenses,
    netProfit,
    lossAmount,
    loggedProfitTotal: capFinancialAmount(loggedProfitTotal, true),
    loansGivenGross: roundedLoansGivenGross,
    loansGivenRepaid: roundedLoansGivenRepaid,
    loansGivenOutstanding,
    loansTakenGross: roundedLoansTakenGross,
    loansTakenRepaid: roundedLoansTakenRepaid,
    loansTakenOutstanding,
    latestCashInHandTotal: capFinancialAmount(latestCashInHandTotal),
    currentBalance,
  };
}

export function getLoanRemainingForEntry(
  loanEntry: BusinessEntry,
  repayments: LoanRepayment[]
): { principal: number; repaid: number; remaining: number } {
  const principal = capFinancialAmount(parseBusinessAmount(loanEntry.answers.q2));
  const seen = new Set<string>();
  const repaid = capFinancialAmount(
    repayments
      .filter((r) => {
        if (!r || typeof r.id !== 'string' || seen.has(r.id)) return false;
        seen.add(r.id);
        return r.loanEntryId === loanEntry.id;
      })
      .reduce((sum, r) => sum + (Number.isFinite(r.amount) ? Math.max(0, r.amount) : 0), 0)
  );
  return {
    principal,
    repaid,
    remaining: capFinancialAmount(principal - repaid),
  };
}

export function matchesBusinessSearch(entry: BusinessEntry, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const isoDate = getBusinessEntryIsoDate(entry);
  const parts = [
    entry.autoDate,
    isoDate,
    String(getBusinessEntryPrimaryAmount(entry)),
    ...Object.values(entry.answers),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return parts.includes(q);
}

export const BUSINESS_QUESTION_KEYS: BusinessQuestionKey[] = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'];

export function isAmountQuestion(tool: BusinessToolType, key: BusinessQuestionKey): boolean {
  switch (tool) {
    case 'earning':
    case 'expense':
      return key === 'q3';
    case 'profit':
      return key === 'q2' || key === 'q3' || key === 'q4';
    case 'loan_given':
      return key === 'q2';
    case 'loan_taken':
      return key === 'q2' || key === 'q6';
    case 'cash_in_hand':
      return true;
  }
}

export function isDateQuestion(tool: BusinessToolType, key: BusinessQuestionKey): boolean {
  switch (tool) {
    case 'earning':
    case 'expense':
      return key === 'q4';
    case 'profit':
      return key === 'q5';
    case 'loan_given':
    case 'loan_taken':
      return key === 'q3' || key === 'q5';
    case 'cash_in_hand':
      return false;
  }
}

export function isPaymentMethodQuestion(tool: BusinessToolType, key: BusinessQuestionKey): boolean {
  switch (tool) {
    case 'earning':
    case 'expense':
      return key === 'q5';
    case 'loan_given':
    case 'loan_taken':
      return key === 'q4';
    case 'profit':
    case 'cash_in_hand':
      return false;
  }
}
