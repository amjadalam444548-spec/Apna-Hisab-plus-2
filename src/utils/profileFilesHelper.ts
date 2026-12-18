import {
  BusinessEntry,
  GoalWithProgress,
  HomeHisabEntry,
  LoanRepayment,
  SavingsEntry,
  SavingsMap,
} from '../types/apna';
import {
  calculateBusinessSummary,
  getBusinessEntryIsoDate,
  getBusinessEntryPartyOrTitle,
  getBusinessEntryPrimaryAmount,
} from './businessCalculations';
import { formatCurrency } from './currency';
import { calculateHomeHisabSummary } from './homeHisabCalculations';

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
export const MAX_PROFILE_PHOTO_BYTES = 1_400_000; // 1.4 MB

export function validateProfilePhotoFile(
  file: File
): { ok: true } | { ok: false; error: string } {
  const mime = (file.type || '').toLowerCase();
  if (mime && !ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    return {
      ok: false,
      error: 'Unsupported image format. Please choose a PNG, JPEG, or WebP photo.',
    };
  }
  if (!mime && !/\.(png|jpe?g|webp)$/i.test(file.name)) {
    return {
      ok: false,
      error: 'Unsupported image file extension. Please choose a PNG, JPEG, or WebP photo.',
    };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      error: 'Selected image file is empty.',
    };
  }
  if (file.size > MAX_PROFILE_PHOTO_BYTES) {
    return {
      ok: false,
      error: 'Photo is too large. Please select an image smaller than 1.4 MB.',
    };
  }
  return { ok: true };
}

/**
 * Neutralizes spreadsheet CSV formula injection (=, +, -, @, tab, CR) before RFC 4180 quoting.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function rowsToSafeCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

export interface StatementPreviewData {
  id: string;
  title: string;
  subtitle: string;
  headers: string[];
  rows: string[][];
  summaryMetrics: Array<{ label: string; value: string }>;
  emptyMessage: string;
}

export function buildSavingsStatement(
  goals: GoalWithProgress[],
  entries: SavingsEntry[],
  currencyCode?: string
): StatementPreviewData {
  const goalNameById = new Map(goals.map((g) => [g.id, g.name]));
  const totalSaved = goals.reduce((s, g) => s + g.totalSaved, 0);
  const totalTarget = goals.reduce((s, g) => s + (g.targetAmount > 0 ? g.targetAmount : 0), 0);

  const rows = entries.map((entry) => [
    entry.date,
    goalNameById.get(entry.goalId) ?? entry.goalId,
    entry.kind === 'withdraw' ? 'Withdrawal' : 'Deposit',
    String(entry.amount),
    entry.notes || '',
  ]);

  return {
    id: 'stmt_savings',
    title: 'Savings Goals & Transactions Statement',
    subtitle: `${goals.length} goals · ${entries.length} transactions`,
    headers: ['Date', 'Goal', 'Type', `Amount (${currencyCode || 'PKR'})`, 'Notes'],
    rows,
    summaryMetrics: [
      { label: 'Total Saved', value: formatCurrency(totalSaved, currencyCode) },
      { label: 'Combined Target', value: formatCurrency(totalTarget, currencyCode) },
      { label: 'Transactions', value: String(entries.length) },
    ],
    emptyMessage: 'No savings transactions recorded yet. Add savings from Home to populate this statement.',
  };
}

export function buildBusinessStatement(
  businessEntries: BusinessEntry[],
  loanRepayments: LoanRepayment[],
  currencyCode?: string
): StatementPreviewData {
  const summary = calculateBusinessSummary(businessEntries, loanRepayments, 'ALL');
  const rows = businessEntries.map((entry) => [
    getBusinessEntryIsoDate(entry),
    entry.tool,
    getBusinessEntryPartyOrTitle(entry) || '-',
    String(getBusinessEntryPrimaryAmount(entry)),
    entry.answers.q6 || '',
  ]);

  return {
    id: 'stmt_business',
    title: 'Business Khata Ledger Statement',
    subtitle: `${businessEntries.length} ledger entries · ${loanRepayments.length} repayments`,
    headers: ['Date', 'Category', 'Party / Detail', `Amount (${currencyCode || 'PKR'})`, 'Notes'],
    rows,
    summaryMetrics: [
      { label: 'Total Income', value: formatCurrency(summary.totalIncome, currencyCode) },
      { label: 'Total Expenses', value: formatCurrency(summary.totalExpenses, currencyCode) },
      { label: 'Current Balance', value: formatCurrency(summary.currentBalance, currencyCode) },
    ],
    emptyMessage: 'No business ledger entries recorded yet.',
  };
}

export function buildHomeHisabStatement(
  homeHisabEntries: HomeHisabEntry[],
  currencyCode?: string
): StatementPreviewData {
  const summary = calculateHomeHisabSummary(homeHisabEntries, 'ALL');
  const rows = homeHisabEntries.map((entry) => [
    entry.date,
    entry.type === 'income' ? 'Budget Income' : 'Household Expense',
    entry.partyOrItem,
    String(entry.amount),
  ]);

  return {
    id: 'stmt_home_hisab',
    title: 'Home Hisab Statement',
    subtitle: `${homeHisabEntries.length} household records`,
    headers: ['Date', 'Type', 'Item / Source', `Amount (${currencyCode || 'PKR'})`],
    rows,
    summaryMetrics: [
      { label: 'Budget Income', value: formatCurrency(summary.totalIncome, currencyCode) },
      { label: 'Total Spent', value: formatCurrency(summary.totalExpense, currencyCode) },
      { label: 'Remaining Budget', value: formatCurrency(summary.remainingBudget, currencyCode) },
    ],
    emptyMessage: 'No Home Hisab income or expense entries recorded yet.',
  };
}

export function buildSavingsMapsStatement(
  maps: SavingsMap[],
  currencyCode?: string
): StatementPreviewData {
  let totalTicked = 0;
  let totalBoxes = 0;
  let totalSaved = 0;

  const rows = maps.map((map) => {
    const completedBoxes = map.boxes.filter((b) => b.completed);
    const saved = completedBoxes.reduce((s, b) => s + b.amount, 0);
    totalTicked += completedBoxes.length;
    totalBoxes += map.boxes.length;
    totalSaved += saved;
    return [
      map.title,
      map.startDate,
      map.endDate,
      `${completedBoxes.length}/${map.boxes.length}`,
      String(saved),
      String(map.targetAmount),
    ];
  });

  return {
    id: 'stmt_maps',
    title: 'Flexible Savings Maps Report',
    subtitle: `${maps.length} maps · ${totalTicked}/${totalBoxes} boxes completed`,
    headers: ['Map Title', 'Start Date', 'End Date', 'Boxes Completed', `Saved (${currencyCode || 'PKR'})`, 'Target'],
    rows,
    summaryMetrics: [
      { label: 'Active Maps', value: String(maps.length) },
      { label: 'Boxes Completed', value: `${totalTicked}/${totalBoxes}` },
      { label: 'Map Savings', value: formatCurrency(totalSaved, currencyCode) },
    ],
    emptyMessage: 'No Flexible Savings Maps created yet.',
  };
}
