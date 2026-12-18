import { formatCurrency } from './currency';

const URDU_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export const MAX_AMOUNT_DIGITS = 10;
export const MAX_FINANCIAL_LIMIT = 1_000_000_000;
export const AMOUNT_LIMIT_EXCEEDED_ERROR =
  'Maximum allowed amount is 1,000,000,000 (10 digits max).';
export const TOTAL_LIMIT_EXCEEDED_ERROR =
  'Total calculated amount cannot exceed 1,000,000,000.';

/**
 * Converts Urdu (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII (0-9)
 * and strips grouping separators (, ٬ spaces).
 */
export function normalizeDigits(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const uIdx = URDU_DIGITS.indexOf(ch);
    if (uIdx !== -1) {
      out += String(uIdx);
      continue;
    }
    const aIdx = ARABIC_DIGITS.indexOf(ch);
    if (aIdx !== -1) {
      out += String(aIdx);
      continue;
    }
    if (ch === '٬' || ch === '٫') {
      if (ch === '٫') out += '.';
      continue;
    }
    out += ch;
  }
  return out;
}

/**
 * Parses an amount string entered in English ("50000"), formatted ("50,000"),
 * or Urdu ("۵۰۰۰۰") into an exact numeric value without rounding or losing digits.
 * Returns null if invalid or empty.
 */
export function parseAmountInput(raw: string): number | null {
  const normalized = normalizeDigits(raw).replace(/[,\s]/g, '').trim();
  if (!normalized) return null;
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;
  return num;
}

export function isWithinFinancialLimit(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= MAX_FINANCIAL_LIMIT;
}

export function isWithinSignedFinancialLimit(value: number): boolean {
  return Number.isFinite(value) && Math.abs(value) <= MAX_FINANCIAL_LIMIT;
}

/**
 * Rounds monetary values safely to prevent IEEE-754 floating-point noise
 * (e.g. 1000000.1 + 0.2 = 1000000.30000000004).
 */
export function roundFinancialAmount(value: number, maxDecimals = 3): number {
  if (!Number.isFinite(value)) return 0;
  if (Math.abs(value) < 1e-9) return 0;
  const clampedDecimals = Math.min(6, Math.max(0, Math.round(maxDecimals)));
  const factor = Math.pow(10, clampedDecimals);
  const rounded = Math.round((value + Math.sign(value) * Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
}

/**
 * Clamps and rounds monetary values within the global 1,000,000,000 safety limit.
 */
export function capFinancialAmount(
  value: number,
  allowNegative = false,
  maxDecimals = 3
): number {
  if (!Number.isFinite(value)) return 0;
  const minVal = allowNegative ? -MAX_FINANCIAL_LIMIT : 0;
  const clamped = Math.min(MAX_FINANCIAL_LIMIT, Math.max(minVal, value));
  return roundFinancialAmount(clamped, maxDecimals);
}

/**
 * Formats a numeric value or raw digit string with commas (e.g. 1000000 -> "1,000,000")
 * without rounding integers, cutting digits, or emitting scientific notation.
 */
export function formatAmountWithCommas(value: string | number): string {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    const cleanNum = roundFinancialAmount(value, 3);
    return new Intl.NumberFormat('en-US', {
      useGrouping: true,
      maximumFractionDigits: 3,
    }).format(cleanNum);
  }

  const rawStr = normalizeDigits(value);
  const cleaned = rawStr.replace(/,/g, '').trim();
  if (!cleaned) return '';

  const isNegative = cleaned.startsWith('-');
  const unsigned = isNegative ? cleaned.slice(1) : cleaned;

  const parts = unsigned.split('.');
  const intPart = parts[0].replace(/\D/g, '');
  if (!intPart && parts.length === 1) return '';

  const formattedInt = (intPart || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = isNegative ? '-' : '';
  if (parts.length > 1) {
    const decPart = parts.slice(1).join('').replace(/\D/g, '');
    return `${sign}${formattedInt}.${decPart}`;
  }
  return `${sign}${formattedInt}`;
}

/**
 * Sanitizes and comma-formats live user typing while accepting English digits,
 * Urdu digits (۵۰۰۰۰), and commas, strictly capped at `maxDigits` (default: 10)
 * numerical digits so an 11th digit cannot be entered.
 */
export function formatLiveAmountInput(
  raw: string,
  maxDigits: number = MAX_AMOUNT_DIGITS
): string {
  const normalized = normalizeDigits(raw).replace(/,/g, '');
  if (!normalized.trim()) return '';

  const digitLimit = Number.isFinite(maxDigits) ? Math.max(1, Math.floor(maxDigits)) : MAX_AMOUNT_DIGITS;

  // Allow up to `digitLimit` digits (0-9) and at most one decimal point
  let seenDot = false;
  let digitCount = 0;
  let clean = '';
  for (const ch of normalized) {
    if (ch >= '0' && ch <= '9') {
      if (digitCount >= digitLimit) {
        continue;
      }
      clean += ch;
      digitCount += 1;
    } else if (ch === '.' && !seenDot && digitCount < digitLimit) {
      seenDot = true;
      if (clean === '') {
        clean = '0.';
        digitCount += 1;
      } else {
        clean += '.';
      }
    }
  }
  if (!clean) return '';

  const dotIdx = clean.indexOf('.');
  if (dotIdx === -1) {
    return clean.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  const intPart = clean.slice(0, dotIdx).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const decPart = clean.slice(dotIdx + 1);
  return `${intPart}.${decPart}`;
}

/**
 * Formats currency accurately with commas, never cutting or hiding digits.
 */
export function formatRsExact(amount: number): string {
  return formatCurrency(amount);
}

/**
 * Converts ISO YYYY-MM-DD to DD/MM/YYYY.
 */
export function isoToDdmmyyyy(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Validates a DD/MM/YYYY date (supports English and Urdu digits)
 * and converts to ISO YYYY-MM-DD, or returns null if invalid.
 */
export function ddmmyyyyToIso(input: string): string | null {
  const normalized = normalizeDigits(input).trim();
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(normalized);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  if (year < 1900 || year > 2100) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;

  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Auto-formats typed DDMMYYYY digits into DD/MM/YYYY as the user types.
 */
export function formatLiveDateInput(raw: string): string {
  const normalized = normalizeDigits(raw);
  // Keep digits and slashes cleanly
  const digits = normalized.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}
