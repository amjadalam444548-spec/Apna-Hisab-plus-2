import { HomeHisabEntry } from '../types/apna';
import { getTodayIso } from './calculations';
import { capFinancialAmount } from './numberAndDate';

export type HomeHisabPeriodFilter = 'ALL' | 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface HomeHisabSummary {
  periodIncome: number;
  periodExpense: number;
  totalIncome: number;
  totalExpense: number;
  remainingBudget: number;
  overspending: number;
  periodRemaining: number;
  periodOverspending: number;
  filteredEntries: HomeHisabEntry[];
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

export function isHomeHisabDateInPeriod(
  isoDate: string,
  period: HomeHisabPeriodFilter,
  todayIso: string = getTodayIso()
): boolean {
  if (period === 'ALL') return true;
  if (period === 'DAILY') return isoDate === todayIso;
  if (period === 'MONTHLY') return isoDate.slice(0, 7) === todayIso.slice(0, 7);

  // WEEKLY: last 7 days inclusive (DST-safe UTC calculation)
  const dUtc = parseIsoUtcMs(isoDate);
  const tUtc = parseIsoUtcMs(todayIso);
  if (dUtc === null || tUtc === null) return false;
  const diffDays = Math.floor((tUtc - dUtc) / 86_400_000);
  return diffDays >= 0 && diffDays < 7;
}

/**
 * Pure deterministic accounting for Home Hisab:
 * - Income adds to Home Hisab Budget.
 * - Expense deducts only from Home Hisab Budget.
 * - Remaining Budget is clamped at 0 minimum (never negative Available Budget).
 * - Overspending (Expense > Income) is tracked separately so other tools are unaffected.
 */
export function calculateHomeHisabSummary(
  entries: HomeHisabEntry[],
  period: HomeHisabPeriodFilter = 'ALL',
  todayIso: string = getTodayIso()
): HomeHisabSummary {
  let totalIncome = 0;
  let totalExpense = 0;
  let periodIncome = 0;
  let periodExpense = 0;
  const filteredEntries: HomeHisabEntry[] = [];

  const seenIds = new Set<string>();

  for (const item of entries) {
    if (!item || typeof item.id !== 'string' || !item.id.trim()) continue;
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    const safeAmount = Number.isFinite(item.amount) && item.amount > 0 ? item.amount : 0;
    if (safeAmount <= 0) continue;

    if (item.type === 'income') {
      totalIncome += safeAmount;
    } else {
      totalExpense += safeAmount;
    }

    if (isHomeHisabDateInPeriod(item.date, period, todayIso)) {
      filteredEntries.push(item);
      if (item.type === 'income') {
        periodIncome += safeAmount;
      } else {
        periodExpense += safeAmount;
      }
    }
  }

  filteredEntries.sort((a, b) =>
    b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt
  );

  const roundedTotalIncome = capFinancialAmount(totalIncome);
  const roundedTotalExpense = capFinancialAmount(totalExpense);
  const roundedPeriodIncome = capFinancialAmount(periodIncome);
  const roundedPeriodExpense = capFinancialAmount(periodExpense);

  const remainingBudget = capFinancialAmount(roundedTotalIncome - roundedTotalExpense);
  const overspending = capFinancialAmount(roundedTotalExpense - roundedTotalIncome);
  const periodRemaining = capFinancialAmount(roundedPeriodIncome - roundedPeriodExpense);
  const periodOverspending = capFinancialAmount(roundedPeriodExpense - roundedPeriodIncome);

  return {
    periodIncome: roundedPeriodIncome,
    periodExpense: roundedPeriodExpense,
    totalIncome: roundedTotalIncome,
    totalExpense: roundedTotalExpense,
    remainingBudget,
    overspending,
    periodRemaining,
    periodOverspending,
    filteredEntries,
  };
}
