import React, { useRef } from 'react';
import { Calendar } from 'lucide-react';
import {
  ddmmyyyyToIso,
  formatLiveAmountInput,
  formatLiveDateInput,
  isoToDdmmyyyy,
  MAX_AMOUNT_DIGITS,
} from '../utils/numberAndDate';

interface AmountInputProps {
  value: string;
  onChange: (formattedValue: string) => void;
  placeholder?: string;
  className?: string;
  id?: string;
  maxDigits?: number;
}

/**
 * Amount input accepting English digits (50000), formatted (50,000),
 * and Urdu digits (۵۰۰۰۰), capped at 10 numerical digits by default.
 */
export const AmountInput: React.FC<AmountInputProps> = ({
  value,
  onChange,
  placeholder = '50,000',
  className = '',
  id,
  maxDigits = MAX_AMOUNT_DIGITS,
}) => {
  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      dir="ltr"
      value={value}
      onChange={(e) => onChange(formatLiveAmountInput(e.target.value, maxDigits))}
      placeholder={placeholder}
      className={`tabular-nums ${className}`}
    />
  );
};

interface DateDdmmyyyyInputProps {
  value: string; // DD/MM/YYYY
  onChange: (ddmmyyyy: string) => void;
  placeholder?: string;
  className?: string;
  id?: string;
}

/**
 * Strict DD/MM/YYYY date input with Urdu/English digit normalization and
 * an optional native calendar picker synced in DD/MM/YYYY format.
 */
export const DateDdmmyyyyInput: React.FC<DateDdmmyyyyInputProps> = ({
  value,
  onChange,
  placeholder = 'DD/MM/YYYY',
  className = '',
  id,
}) => {
  const hiddenPickerRef = useRef<HTMLInputElement | null>(null);
  const validIso = ddmmyyyyToIso(value) ?? '';

  return (
    <div className="relative flex items-center">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        dir="ltr"
        maxLength={10}
        value={value}
        onChange={(e) => onChange(formatLiveDateInput(e.target.value))}
        placeholder={placeholder}
        className={`tabular-nums pe-11 ${className}`}
      />
      <button
        type="button"
        onClick={() => {
          const el = hiddenPickerRef.current;
          if (!el) return;
          if (typeof el.showPicker === 'function') {
            el.showPicker();
          } else {
            el.click();
          }
        }}
        aria-label="Select Date"
        className="absolute right-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-50"
      >
        <Calendar className="h-4 w-4" />
      </button>
      <input
        ref={hiddenPickerRef}
        type="date"
        value={validIso}
        onChange={(e) => {
          const formatted = isoToDdmmyyyy(e.target.value);
          if (formatted) onChange(formatted);
        }}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
    </div>
  );
};
