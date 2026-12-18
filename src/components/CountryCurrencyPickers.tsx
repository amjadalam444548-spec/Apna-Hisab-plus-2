import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, Coins, Globe, Search } from 'lucide-react';
import {
  COUNTRY_CURRENCY_CATALOG,
  CountryCurrencyOption,
  CurrencyCatalogItem,
  getCountryOption,
  getCurrencyOption,
  SUPPORTED_CURRENCIES,
} from '../utils/currency';

interface CountrySelectorDropdownProps {
  selectedCountryCode?: string;
  onSelectCountry: (option: CountryCurrencyOption) => void;
  defaultOpen?: boolean;
  label?: string;
}

const COUNTRY_SEARCH_ALIASES: Record<string, string> = {
  AE: 'uae u.a.e emirates dubai abu dhabi',
  AU: 'aus oz',
  BD: 'bangla',
  CA: 'can',
  CH: 'swiss schweiz suisse',
  CN: 'prc',
  DE: 'deutschland',
  ES: 'espana spain',
  FR: 'republique francaise',
  GB: 'uk u.k. britain great britain england scotland wales',
  ID: 'indo',
  IN: 'bharat hindustan',
  JP: 'nippon nihon',
  KR: 'south korea rok',
  NL: 'holland',
  NZ: 'aotearoa',
  PK: 'pak',
  SA: 'ksa kingdom of saudi arabia',
  TR: 'turkiye',
  US: 'usa u.s. u.s.a america united states of america',
  ZA: 'rsa',
};

export const CountrySelectorDropdown: React.FC<CountrySelectorDropdownProps> = ({
  selectedCountryCode,
  onSelectCountry,
  defaultOpen = false,
  label,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [search, setSearch] = useState('');

  const activeCountry = getCountryOption(selectedCountryCode);

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return COUNTRY_CURRENCY_CATALOG;
    return COUNTRY_CURRENCY_CATALOG.filter((item) => {
      const aliases = COUNTRY_SEARCH_ALIASES[item.countryCode] ?? '';
      return (
        item.countryName.toLowerCase().includes(q) ||
        item.countryCode.toLowerCase().includes(q) ||
        item.dialCode.toLowerCase().includes(q) ||
        item.currencyCode.toLowerCase().includes(q) ||
        item.currencyName.toLowerCase().includes(q) ||
        aliases.includes(q)
      );
    });
  }, [search]);

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-xs font-extrabold text-zinc-700">{label}</label>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-[#FFF8F0]/60 px-3.5 py-2 text-start transition-colors hover:border-[#0B7A43] focus:border-[#0B7A43] focus:outline-none"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="text-xl leading-none" aria-hidden="true">
            {activeCountry.flag}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-zinc-950">
              {activeCountry.countryName}{' '}
              <span className="font-semibold text-zinc-500">({activeCountry.dialCode})</span>
            </p>
            <p className="truncate text-[11px] font-medium text-zinc-500">
              {activeCountry.countryCode} · Default: {activeCountry.currencyCode} ({activeCountry.displaySymbol})
            </p>
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#0B7A43] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="rounded-2xl border border-emerald-200 bg-white p-2.5 shadow-sm space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search country name, ISO code, or dial code (+92, US, UK)..."
              className="min-h-[42px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/40 ps-9 pe-3 text-xs font-semibold text-zinc-900 focus:border-[#0B7A43] focus:outline-none"
            />
          </div>

          <div className="max-h-60 space-y-1 overflow-y-auto pe-1">
            {filteredCountries.map((country) => {
              const isSelected = activeCountry.countryCode === country.countryCode;
              return (
                <button
                  key={country.countryCode}
                  type="button"
                  onClick={() => {
                    onSelectCountry(country);
                    if (!defaultOpen) {
                      setOpen(false);
                    }
                  }}
                  className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-start transition-colors ${
                    isSelected
                      ? 'border-[#0B7A43] bg-[#E8F5E9] text-emerald-950'
                      : 'border-transparent bg-white text-zinc-800 hover:border-zinc-200 hover:bg-[#FFF8F0]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="text-lg leading-none" aria-hidden="true">
                      {country.flag}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-zinc-950">
                        {country.countryName}{' '}
                        <span className="font-semibold text-zinc-500">{country.dialCode}</span>
                      </p>
                      <p className="truncate text-[10px] font-medium text-zinc-500">
                        {country.countryCode} · {country.currencyName}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums text-[11px] font-extrabold tracking-wide text-[#0B7A43]">
                      {country.currencyCode}
                    </span>
                    {isSelected && <Check className="h-4 w-4 text-[#0B7A43]" />}
                  </div>
                </button>
              );
            })}

            {filteredCountries.length === 0 && (
              <div className="flex flex-col items-center gap-1 py-5 text-center text-xs text-zinc-500">
                <Globe className="h-4 w-4 text-zinc-400" />
                <span>No matching country found.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface CurrencySelectorDropdownProps {
  selectedCurrencyCode?: string;
  onSelectCurrency: (currency: CurrencyCatalogItem) => void;
  defaultOpen?: boolean;
  label?: string;
}

export const CurrencySelectorDropdown: React.FC<CurrencySelectorDropdownProps> = ({
  selectedCurrencyCode,
  onSelectCurrency,
  defaultOpen = false,
  label,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [search, setSearch] = useState('');

  const activeCurrency = getCurrencyOption(selectedCurrencyCode);

  const filteredCurrencies = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SUPPORTED_CURRENCIES;
    return SUPPORTED_CURRENCIES.filter((curr) =>
      curr.currencyCode.toLowerCase().includes(q) ||
      curr.currencyName.toLowerCase().includes(q) ||
      curr.displaySymbol.toLowerCase().includes(q) ||
      curr.symbol.toLowerCase().includes(q) ||
      curr.associatedCountries.some((c) => {
        const aliases = COUNTRY_SEARCH_ALIASES[c.countryCode] ?? '';
        return (
          c.countryName.toLowerCase().includes(q) ||
          c.countryCode.toLowerCase().includes(q) ||
          aliases.includes(q)
        );
      })
    );
  }, [search]);

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-xs font-extrabold text-zinc-700">{label}</label>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-[#FFF8F0]/60 px-3.5 py-2 text-start transition-colors hover:border-[#0B7A43] focus:border-[#0B7A43] focus:outline-none"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 min-w-[38px] shrink-0 items-center justify-center rounded-lg bg-[#0B7A43] px-2 text-xs font-extrabold text-white">
            {activeCurrency.displaySymbol}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-zinc-950">
              {activeCurrency.currencyCode} – {activeCurrency.currencyName} – {activeCurrency.displaySymbol}
            </p>
            <p className="truncate text-[11px] font-medium text-zinc-500">
              {activeCurrency.associatedCountries
                .slice(0, 3)
                .map((c) => `${c.flag} ${c.countryName}`)
                .join(', ')}
              {activeCurrency.associatedCountries.length > 3
                ? ` +${activeCurrency.associatedCountries.length - 3} more`
                : ''}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#0B7A43] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="rounded-2xl border border-emerald-200 bg-white p-2.5 shadow-sm space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search currency code, name, symbol, or country (PKR, USD, EUR, £)..."
              className="min-h-[42px] w-full rounded-xl border border-zinc-200 bg-[#FFF8F0]/40 ps-9 pe-3 text-xs font-semibold text-zinc-900 focus:border-[#0B7A43] focus:outline-none"
            />
          </div>

          <div className="max-h-60 space-y-1 overflow-y-auto pe-1">
            {filteredCurrencies.map((curr) => {
              const isSelected = activeCurrency.currencyCode === curr.currencyCode;
              const assocPreview = curr.associatedCountries
                .slice(0, 3)
                .map((c) => `${c.flag} ${c.countryName}`)
                .join(', ');
              const extraCount = Math.max(0, curr.associatedCountries.length - 3);

              return (
                <button
                  key={curr.currencyCode}
                  type="button"
                  onClick={() => {
                    onSelectCurrency(curr);
                    if (!defaultOpen) {
                      setOpen(false);
                    }
                  }}
                  className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-start transition-colors ${
                    isSelected
                      ? 'border-[#0B7A43] bg-[#E8F5E9] text-emerald-950'
                      : 'border-transparent bg-white text-zinc-800 hover:border-zinc-200 hover:bg-[#FFF8F0]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 min-w-[40px] shrink-0 items-center justify-center rounded-lg bg-emerald-50 px-1.5 text-xs font-extrabold text-[#0B7A43]">
                      {curr.displaySymbol}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-zinc-950">
                        {curr.currencyCode} – {curr.currencyName}
                      </p>
                      <p className="truncate text-[10px] font-medium text-zinc-500">
                        {assocPreview}
                        {extraCount > 0 ? ` +${extraCount} more` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums text-[11px] font-extrabold text-[#F97316]">
                      {curr.displaySymbol}
                    </span>
                    {isSelected && <Check className="h-4 w-4 text-[#0B7A43]" />}
                  </div>
                </button>
              );
            })}

            {filteredCurrencies.length === 0 && (
              <div className="flex flex-col items-center gap-1 py-5 text-center text-xs text-zinc-500">
                <Coins className="h-4 w-4 text-zinc-400" />
                <span>No matching currency found.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
