export interface CountryCurrencyOption {
  countryCode: string;
  countryName: string;
  dialCode: string;
  flag: string;
  currencyCode: string;
  currencyName: string;
  /** Prefix used when formatting monetary amounts (never repeats "Rs") */
  symbol: string;
  /** Human-friendly symbol displayed in currency pickers (e.g. "Rs" for PKR, "$" for USD) */
  displaySymbol: string;
  /** Number of decimal digits normally displayed when fractional cents exist */
  maxDecimals: number;
  /** True when currency symbol attaches cleanly without a trailing space (e.g. $50, £50) */
  compactSymbol: boolean;
}

export interface CurrencyCatalogItem {
  currencyCode: string;
  currencyName: string;
  symbol: string;
  displaySymbol: string;
  maxDecimals: number;
  compactSymbol: boolean;
  associatedCountries: Array<{
    countryCode: string;
    countryName: string;
    flag: string;
  }>;
}

interface CurrencyMeta {
  currencyName: string;
  symbol: string;
  displaySymbol: string;
  maxDecimals: number;
  compactSymbol: boolean;
}

type RawCountryTuple = [
  countryCode: string,
  countryName: string,
  dialCode: string,
  currencyCode: string,
];

function countryCodeToFlag(iso2: string): string {
  const upper = iso2.toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return '🏳️';
  return String.fromCodePoint(
    0x1f1e6 + upper.charCodeAt(0) - 65,
    0x1f1e6 + upper.charCodeAt(1) - 65
  );
}

const CURRENCY_METADATA: Record<string, CurrencyMeta> = {
  AED: { currencyName: 'UAE Dirham', symbol: 'AED', displaySymbol: 'د.إ', maxDecimals: 2, compactSymbol: false },
  AFN: { currencyName: 'Afghan Afghani', symbol: 'AFN', displaySymbol: '؋', maxDecimals: 2, compactSymbol: false },
  ALL: { currencyName: 'Albanian Lek', symbol: 'ALL', displaySymbol: 'L', maxDecimals: 2, compactSymbol: false },
  AMD: { currencyName: 'Armenian Dram', symbol: 'AMD', displaySymbol: '֏', maxDecimals: 2, compactSymbol: false },
  AOA: { currencyName: 'Angolan Kwanza', symbol: 'AOA', displaySymbol: 'Kz', maxDecimals: 2, compactSymbol: false },
  ARS: { currencyName: 'Argentine Peso', symbol: 'ARS', displaySymbol: '$', maxDecimals: 2, compactSymbol: false },
  AUD: { currencyName: 'Australian Dollar', symbol: 'A$', displaySymbol: 'A$', maxDecimals: 2, compactSymbol: true },
  AZN: { currencyName: 'Azerbaijani Manat', symbol: 'AZN', displaySymbol: '₼', maxDecimals: 2, compactSymbol: false },
  BAM: { currencyName: 'Bosnia-Herzegovina Convertible Mark', symbol: 'KM', displaySymbol: 'KM', maxDecimals: 2, compactSymbol: false },
  BBD: { currencyName: 'Barbadian Dollar', symbol: 'BBD', displaySymbol: '$', maxDecimals: 2, compactSymbol: false },
  BDT: { currencyName: 'Bangladeshi Taka', symbol: '৳', displaySymbol: '৳', maxDecimals: 2, compactSymbol: true },
  BGN: { currencyName: 'Bulgarian Lev', symbol: 'BGN', displaySymbol: 'лв', maxDecimals: 2, compactSymbol: false },
  BHD: { currencyName: 'Bahraini Dinar', symbol: 'BHD', displaySymbol: 'BD', maxDecimals: 3, compactSymbol: false },
  BIF: { currencyName: 'Burundian Franc', symbol: 'BIF', displaySymbol: 'FBu', maxDecimals: 0, compactSymbol: false },
  BND: { currencyName: 'Brunei Dollar', symbol: 'BND', displaySymbol: 'B$', maxDecimals: 2, compactSymbol: false },
  BOB: { currencyName: 'Bolivian Boliviano', symbol: 'BOB', displaySymbol: 'Bs', maxDecimals: 2, compactSymbol: false },
  BRL: { currencyName: 'Brazilian Real', symbol: 'R$', displaySymbol: 'R$', maxDecimals: 2, compactSymbol: true },
  BSD: { currencyName: 'Bahamian Dollar', symbol: 'BSD', displaySymbol: '$', maxDecimals: 2, compactSymbol: false },
  BTN: { currencyName: 'Bhutanese Ngultrum', symbol: 'BTN', displaySymbol: 'Nu.', maxDecimals: 2, compactSymbol: false },
  BWP: { currencyName: 'Botswana Pula', symbol: 'BWP', displaySymbol: 'P', maxDecimals: 2, compactSymbol: false },
  BYN: { currencyName: 'Belarusian Ruble', symbol: 'BYN', displaySymbol: 'Br', maxDecimals: 2, compactSymbol: false },
  BZD: { currencyName: 'Belize Dollar', symbol: 'BZD', displaySymbol: 'BZ$', maxDecimals: 2, compactSymbol: false },
  CAD: { currencyName: 'Canadian Dollar', symbol: 'CA$', displaySymbol: 'CA$', maxDecimals: 2, compactSymbol: true },
  CDF: { currencyName: 'Congolese Franc', symbol: 'CDF', displaySymbol: 'FC', maxDecimals: 2, compactSymbol: false },
  CHF: { currencyName: 'Swiss Franc', symbol: 'CHF', displaySymbol: 'CHF', maxDecimals: 2, compactSymbol: false },
  CLP: { currencyName: 'Chilean Peso', symbol: 'CLP', displaySymbol: '$', maxDecimals: 0, compactSymbol: false },
  CNY: { currencyName: 'Chinese Yuan', symbol: '¥', displaySymbol: '¥', maxDecimals: 2, compactSymbol: true },
  COP: { currencyName: 'Colombian Peso', symbol: 'COP', displaySymbol: '$', maxDecimals: 2, compactSymbol: false },
  CRC: { currencyName: 'Costa Rican Colón', symbol: 'CRC', displaySymbol: '₡', maxDecimals: 2, compactSymbol: false },
  CUP: { currencyName: 'Cuban Peso', symbol: 'CUP', displaySymbol: '$', maxDecimals: 2, compactSymbol: false },
  CVE: { currencyName: 'Cape Verdean Escudo', symbol: 'CVE', displaySymbol: '$', maxDecimals: 2, compactSymbol: false },
  CZK: { currencyName: 'Czech Koruna', symbol: 'CZK', displaySymbol: 'Kč', maxDecimals: 2, compactSymbol: false },
  DJF: { currencyName: 'Djiboutian Franc', symbol: 'DJF', displaySymbol: 'Fdj', maxDecimals: 0, compactSymbol: false },
  DKK: { currencyName: 'Danish Krone', symbol: 'DKK', displaySymbol: 'kr', maxDecimals: 2, compactSymbol: false },
  DOP: { currencyName: 'Dominican Peso', symbol: 'DOP', displaySymbol: 'RD$', maxDecimals: 2, compactSymbol: false },
  DZD: { currencyName: 'Algerian Dinar', symbol: 'DZD', displaySymbol: 'DA', maxDecimals: 2, compactSymbol: false },
  EGP: { currencyName: 'Egyptian Pound', symbol: 'EGP', displaySymbol: 'E£', maxDecimals: 2, compactSymbol: false },
  ERN: { currencyName: 'Eritrean Nakfa', symbol: 'ERN', displaySymbol: 'Nfk', maxDecimals: 2, compactSymbol: false },
  ETB: { currencyName: 'Ethiopian Birr', symbol: 'ETB', displaySymbol: 'Br', maxDecimals: 2, compactSymbol: false },
  EUR: { currencyName: 'Euro', symbol: '€', displaySymbol: '€', maxDecimals: 2, compactSymbol: true },
  FJD: { currencyName: 'Fijian Dollar', symbol: 'FJD', displaySymbol: 'FJ$', maxDecimals: 2, compactSymbol: false },
  GBP: { currencyName: 'British Pound', symbol: '£', displaySymbol: '£', maxDecimals: 2, compactSymbol: true },
  GEL: { currencyName: 'Georgian Lari', symbol: 'GEL', displaySymbol: '₾', maxDecimals: 2, compactSymbol: false },
  GHS: { currencyName: 'Ghanaian Cedi', symbol: 'GHS', displaySymbol: '₵', maxDecimals: 2, compactSymbol: false },
  GMD: { currencyName: 'Gambian Dalasi', symbol: 'GMD', displaySymbol: 'D', maxDecimals: 2, compactSymbol: false },
  GNF: { currencyName: 'Guinean Franc', symbol: 'GNF', displaySymbol: 'FG', maxDecimals: 0, compactSymbol: false },
  GTQ: { currencyName: 'Guatemalan Quetzal', symbol: 'GTQ', displaySymbol: 'Q', maxDecimals: 2, compactSymbol: false },
  GYD: { currencyName: 'Guyanese Dollar', symbol: 'GYD', displaySymbol: 'G$', maxDecimals: 2, compactSymbol: false },
  HKD: { currencyName: 'Hong Kong Dollar', symbol: 'HK$', displaySymbol: 'HK$', maxDecimals: 2, compactSymbol: true },
  HNL: { currencyName: 'Honduran Lempira', symbol: 'HNL', displaySymbol: 'L', maxDecimals: 2, compactSymbol: false },
  HTG: { currencyName: 'Haitian Gourde', symbol: 'HTG', displaySymbol: 'G', maxDecimals: 2, compactSymbol: false },
  HUF: { currencyName: 'Hungarian Forint', symbol: 'HUF', displaySymbol: 'Ft', maxDecimals: 2, compactSymbol: false },
  IDR: { currencyName: 'Indonesian Rupiah', symbol: 'Rp', displaySymbol: 'Rp', maxDecimals: 0, compactSymbol: false },
  ILS: { currencyName: 'Israeli New Shekel', symbol: '₪', displaySymbol: '₪', maxDecimals: 2, compactSymbol: true },
  INR: { currencyName: 'Indian Rupee', symbol: '₹', displaySymbol: '₹', maxDecimals: 2, compactSymbol: true },
  IQD: { currencyName: 'Iraqi Dinar', symbol: 'IQD', displaySymbol: 'IQD', maxDecimals: 3, compactSymbol: false },
  IRR: { currencyName: 'Iranian Rial', symbol: 'IRR', displaySymbol: '﷼', maxDecimals: 2, compactSymbol: false },
  ISK: { currencyName: 'Icelandic Króna', symbol: 'ISK', displaySymbol: 'kr', maxDecimals: 0, compactSymbol: false },
  JMD: { currencyName: 'Jamaican Dollar', symbol: 'JMD', displaySymbol: 'J$', maxDecimals: 2, compactSymbol: false },
  JOD: { currencyName: 'Jordanian Dinar', symbol: 'JOD', displaySymbol: 'JD', maxDecimals: 3, compactSymbol: false },
  JPY: { currencyName: 'Japanese Yen', symbol: '¥', displaySymbol: '¥', maxDecimals: 0, compactSymbol: true },
  KES: { currencyName: 'Kenyan Shilling', symbol: 'KES', displaySymbol: 'KSh', maxDecimals: 2, compactSymbol: false },
  KGS: { currencyName: 'Kyrgyzstani Som', symbol: 'KGS', displaySymbol: 'с', maxDecimals: 2, compactSymbol: false },
  KHR: { currencyName: 'Cambodian Riel', symbol: 'KHR', displaySymbol: '៛', maxDecimals: 2, compactSymbol: false },
  KMF: { currencyName: 'Comorian Franc', symbol: 'KMF', displaySymbol: 'CF', maxDecimals: 0, compactSymbol: false },
  KPW: { currencyName: 'North Korean Won', symbol: 'KPW', displaySymbol: '₩', maxDecimals: 2, compactSymbol: false },
  KRW: { currencyName: 'South Korean Won', symbol: '₩', displaySymbol: '₩', maxDecimals: 0, compactSymbol: true },
  KWD: { currencyName: 'Kuwaiti Dinar', symbol: 'KWD', displaySymbol: 'KD', maxDecimals: 3, compactSymbol: false },
  KZT: { currencyName: 'Kazakhstani Tenge', symbol: 'KZT', displaySymbol: '₸', maxDecimals: 2, compactSymbol: false },
  LAK: { currencyName: 'Laotian Kip', symbol: 'LAK', displaySymbol: '₭', maxDecimals: 2, compactSymbol: false },
  LBP: { currencyName: 'Lebanese Pound', symbol: 'LBP', displaySymbol: 'L£', maxDecimals: 2, compactSymbol: false },
  LKR: { currencyName: 'Sri Lankan Rupee', symbol: 'LKR', displaySymbol: 'Rs', maxDecimals: 2, compactSymbol: false },
  LRD: { currencyName: 'Liberian Dollar', symbol: 'LRD', displaySymbol: 'L$', maxDecimals: 2, compactSymbol: false },
  LSL: { currencyName: 'Lesotho Loti', symbol: 'LSL', displaySymbol: 'L', maxDecimals: 2, compactSymbol: false },
  LYD: { currencyName: 'Libyan Dinar', symbol: 'LYD', displaySymbol: 'LD', maxDecimals: 3, compactSymbol: false },
  MAD: { currencyName: 'Moroccan Dirham', symbol: 'MAD', displaySymbol: 'د.م.', maxDecimals: 2, compactSymbol: false },
  MDL: { currencyName: 'Moldovan Leu', symbol: 'MDL', displaySymbol: 'L', maxDecimals: 2, compactSymbol: false },
  MGA: { currencyName: 'Malagasy Ariary', symbol: 'MGA', displaySymbol: 'Ar', maxDecimals: 2, compactSymbol: false },
  MKD: { currencyName: 'Macedonian Denar', symbol: 'MKD', displaySymbol: 'ден', maxDecimals: 2, compactSymbol: false },
  MMK: { currencyName: 'Myanmar Kyat', symbol: 'MMK', displaySymbol: 'K', maxDecimals: 2, compactSymbol: false },
  MNT: { currencyName: 'Mongolian Tugrik', symbol: 'MNT', displaySymbol: '₮', maxDecimals: 2, compactSymbol: false },
  MRU: { currencyName: 'Mauritanian Ouguiya', symbol: 'MRU', displaySymbol: 'UM', maxDecimals: 2, compactSymbol: false },
  MUR: { currencyName: 'Mauritian Rupee', symbol: 'MUR', displaySymbol: '₨', maxDecimals: 2, compactSymbol: false },
  MVR: { currencyName: 'Maldivian Rufiyaa', symbol: 'MVR', displaySymbol: 'Rf', maxDecimals: 2, compactSymbol: false },
  MWK: { currencyName: 'Malawian Kwacha', symbol: 'MWK', displaySymbol: 'MK', maxDecimals: 2, compactSymbol: false },
  MXN: { currencyName: 'Mexican Peso', symbol: 'MX$', displaySymbol: 'MX$', maxDecimals: 2, compactSymbol: true },
  MYR: { currencyName: 'Malaysian Ringgit', symbol: 'RM', displaySymbol: 'RM', maxDecimals: 2, compactSymbol: false },
  MZN: { currencyName: 'Mozambican Metical', symbol: 'MZN', displaySymbol: 'MT', maxDecimals: 2, compactSymbol: false },
  NAD: { currencyName: 'Namibian Dollar', symbol: 'NAD', displaySymbol: 'N$', maxDecimals: 2, compactSymbol: false },
  NGN: { currencyName: 'Nigerian Naira', symbol: '₦', displaySymbol: '₦', maxDecimals: 2, compactSymbol: true },
  NIO: { currencyName: 'Nicaraguan Córdoba', symbol: 'NIO', displaySymbol: 'C$', maxDecimals: 2, compactSymbol: false },
  NOK: { currencyName: 'Norwegian Krone', symbol: 'NOK', displaySymbol: 'kr', maxDecimals: 2, compactSymbol: false },
  NPR: { currencyName: 'Nepalese Rupee', symbol: 'NPR', displaySymbol: '₨', maxDecimals: 2, compactSymbol: false },
  NZD: { currencyName: 'New Zealand Dollar', symbol: 'NZ$', displaySymbol: 'NZ$', maxDecimals: 2, compactSymbol: true },
  OMR: { currencyName: 'Omani Rial', symbol: 'OMR', displaySymbol: 'OMR', maxDecimals: 3, compactSymbol: false },
  PAB: { currencyName: 'Panamanian Balboa', symbol: 'PAB', displaySymbol: 'B/.', maxDecimals: 2, compactSymbol: false },
  PEN: { currencyName: 'Peruvian Sol', symbol: 'PEN', displaySymbol: 'S/', maxDecimals: 2, compactSymbol: false },
  PGK: { currencyName: 'Papua New Guinean Kina', symbol: 'PGK', displaySymbol: 'K', maxDecimals: 2, compactSymbol: false },
  PHP: { currencyName: 'Philippine Peso', symbol: '₱', displaySymbol: '₱', maxDecimals: 2, compactSymbol: true },
  PKR: { currencyName: 'Pakistani Rupee', symbol: 'PKR', displaySymbol: 'Rs', maxDecimals: 2, compactSymbol: false },
  PLN: { currencyName: 'Polish Złoty', symbol: 'PLN', displaySymbol: 'zł', maxDecimals: 2, compactSymbol: false },
  PYG: { currencyName: 'Paraguayan Guaraní', symbol: 'PYG', displaySymbol: '₲', maxDecimals: 0, compactSymbol: false },
  QAR: { currencyName: 'Qatari Riyal', symbol: 'QAR', displaySymbol: 'QAR', maxDecimals: 2, compactSymbol: false },
  RON: { currencyName: 'Romanian Leu', symbol: 'RON', displaySymbol: 'lei', maxDecimals: 2, compactSymbol: false },
  RSD: { currencyName: 'Serbian Dinar', symbol: 'RSD', displaySymbol: 'din', maxDecimals: 2, compactSymbol: false },
  RUB: { currencyName: 'Russian Ruble', symbol: 'RUB', displaySymbol: '₽', maxDecimals: 2, compactSymbol: false },
  RWF: { currencyName: 'Rwandan Franc', symbol: 'RWF', displaySymbol: 'RF', maxDecimals: 0, compactSymbol: false },
  SAR: { currencyName: 'Saudi Riyal', symbol: 'SAR', displaySymbol: 'ر.س', maxDecimals: 2, compactSymbol: false },
  SBD: { currencyName: 'Solomon Islands Dollar', symbol: 'SBD', displaySymbol: 'SI$', maxDecimals: 2, compactSymbol: false },
  SCR: { currencyName: 'Seychellois Rupee', symbol: 'SCR', displaySymbol: 'SR', maxDecimals: 2, compactSymbol: false },
  SDG: { currencyName: 'Sudanese Pound', symbol: 'SDG', displaySymbol: 'SDG', maxDecimals: 2, compactSymbol: false },
  SEK: { currencyName: 'Swedish Krona', symbol: 'SEK', displaySymbol: 'kr', maxDecimals: 2, compactSymbol: false },
  SGD: { currencyName: 'Singapore Dollar', symbol: 'S$', displaySymbol: 'S$', maxDecimals: 2, compactSymbol: true },
  SLE: { currencyName: 'Sierra Leonean Leone', symbol: 'SLE', displaySymbol: 'Le', maxDecimals: 2, compactSymbol: false },
  SOS: { currencyName: 'Somali Shilling', symbol: 'SOS', displaySymbol: 'Sh', maxDecimals: 2, compactSymbol: false },
  SRD: { currencyName: 'Surinamese Dollar', symbol: 'SRD', displaySymbol: '$', maxDecimals: 2, compactSymbol: false },
  SSP: { currencyName: 'South Sudanese Pound', symbol: 'SSP', displaySymbol: '£', maxDecimals: 2, compactSymbol: false },
  STN: { currencyName: 'São Tomé and Príncipe Dobra', symbol: 'STN', displaySymbol: 'Db', maxDecimals: 2, compactSymbol: false },
  SYP: { currencyName: 'Syrian Pound', symbol: 'SYP', displaySymbol: '£S', maxDecimals: 2, compactSymbol: false },
  SZL: { currencyName: 'Swazi Lilangeni', symbol: 'SZL', displaySymbol: 'E', maxDecimals: 2, compactSymbol: false },
  THB: { currencyName: 'Thai Baht', symbol: '฿', displaySymbol: '฿', maxDecimals: 2, compactSymbol: true },
  TJS: { currencyName: 'Tajikistani Somoni', symbol: 'TJS', displaySymbol: 'SM', maxDecimals: 2, compactSymbol: false },
  TMT: { currencyName: 'Turkmenistani Manat', symbol: 'TMT', displaySymbol: 'T', maxDecimals: 2, compactSymbol: false },
  TND: { currencyName: 'Tunisian Dinar', symbol: 'TND', displaySymbol: 'DT', maxDecimals: 3, compactSymbol: false },
  TOP: { currencyName: 'Tongan Paʻanga', symbol: 'TOP', displaySymbol: 'T$', maxDecimals: 2, compactSymbol: false },
  TRY: { currencyName: 'Turkish Lira', symbol: '₺', displaySymbol: '₺', maxDecimals: 2, compactSymbol: true },
  TTD: { currencyName: 'Trinidad and Tobago Dollar', symbol: 'TTD', displaySymbol: 'TT$', maxDecimals: 2, compactSymbol: false },
  TWD: { currencyName: 'New Taiwan Dollar', symbol: 'NT$', displaySymbol: 'NT$', maxDecimals: 2, compactSymbol: true },
  TZS: { currencyName: 'Tanzanian Shilling', symbol: 'TZS', displaySymbol: 'TSh', maxDecimals: 2, compactSymbol: false },
  UAH: { currencyName: 'Ukrainian Hryvnia', symbol: '₴', displaySymbol: '₴', maxDecimals: 2, compactSymbol: true },
  UGX: { currencyName: 'Ugandan Shilling', symbol: 'UGX', displaySymbol: 'USh', maxDecimals: 0, compactSymbol: false },
  USD: { currencyName: 'US Dollar', symbol: '$', displaySymbol: '$', maxDecimals: 2, compactSymbol: true },
  UYU: { currencyName: 'Uruguayan Peso', symbol: 'UYU', displaySymbol: '$U', maxDecimals: 2, compactSymbol: false },
  UZS: { currencyName: 'Uzbekistani Som', symbol: 'UZS', displaySymbol: "so'm", maxDecimals: 2, compactSymbol: false },
  VES: { currencyName: 'Venezuelan Bolívar', symbol: 'VES', displaySymbol: 'Bs.S', maxDecimals: 2, compactSymbol: false },
  VND: { currencyName: 'Vietnamese Dong', symbol: '₫', displaySymbol: '₫', maxDecimals: 0, compactSymbol: true },
  VUV: { currencyName: 'Vanuatu Vatu', symbol: 'VUV', displaySymbol: 'VT', maxDecimals: 0, compactSymbol: false },
  WST: { currencyName: 'Samoan Tālā', symbol: 'WST', displaySymbol: 'WS$', maxDecimals: 2, compactSymbol: false },
  XAF: { currencyName: 'Central African CFA Franc', symbol: 'XAF', displaySymbol: 'FCFA', maxDecimals: 0, compactSymbol: false },
  XCD: { currencyName: 'East Caribbean Dollar', symbol: 'EC$', displaySymbol: 'EC$', maxDecimals: 2, compactSymbol: true },
  XOF: { currencyName: 'West African CFA Franc', symbol: 'XOF', displaySymbol: 'CFA', maxDecimals: 0, compactSymbol: false },
  YER: { currencyName: 'Yemeni Rial', symbol: 'YER', displaySymbol: '﷼', maxDecimals: 2, compactSymbol: false },
  ZAR: { currencyName: 'South African Rand', symbol: 'ZAR', displaySymbol: 'R', maxDecimals: 2, compactSymbol: false },
  ZMW: { currencyName: 'Zambian Kwacha', symbol: 'ZMW', displaySymbol: 'ZK', maxDecimals: 2, compactSymbol: false },
  ZWG: { currencyName: 'Zimbabwe Gold', symbol: 'ZWG', displaySymbol: 'ZiG', maxDecimals: 2, compactSymbol: false },
};

// Popular countries placed first, followed by all remaining recognized ISO 3166-1 countries alphabetically
const RAW_COUNTRIES: RawCountryTuple[] = [
  ['PK', 'Pakistan', '+92', 'PKR'],
  ['US', 'United States', '+1', 'USD'],
  ['GB', 'United Kingdom', '+44', 'GBP'],
  ['SA', 'Saudi Arabia', '+966', 'SAR'],
  ['AE', 'United Arab Emirates', '+971', 'AED'],
  ['IN', 'India', '+91', 'INR'],
  ['CA', 'Canada', '+1', 'CAD'],
  ['AU', 'Australia', '+61', 'AUD'],
  ['TR', 'Turkey', '+90', 'TRY'],
  ['ID', 'Indonesia', '+62', 'IDR'],
  ['FR', 'France', '+33', 'EUR'],
  ['DE', 'Germany', '+49', 'EUR'],
  ['MY', 'Malaysia', '+60', 'MYR'],
  ['BD', 'Bangladesh', '+880', 'BDT'],
  ['QA', 'Qatar', '+974', 'QAR'],
  ['KW', 'Kuwait', '+965', 'KWD'],
  ['OM', 'Oman', '+968', 'OMR'],
  ['BH', 'Bahrain', '+973', 'BHD'],
  ['EG', 'Egypt', '+20', 'EGP'],
  ['AF', 'Afghanistan', '+93', 'AFN'],
  ['AL', 'Albania', '+355', 'ALL'],
  ['DZ', 'Algeria', '+213', 'DZD'],
  ['AD', 'Andorra', '+376', 'EUR'],
  ['AO', 'Angola', '+244', 'AOA'],
  ['AG', 'Antigua and Barbuda', '+1-268', 'XCD'],
  ['AR', 'Argentina', '+54', 'ARS'],
  ['AM', 'Armenia', '+374', 'AMD'],
  ['AT', 'Austria', '+43', 'EUR'],
  ['AZ', 'Azerbaijan', '+994', 'AZN'],
  ['BS', 'Bahamas', '+1-242', 'BSD'],
  ['BB', 'Barbados', '+1-246', 'BBD'],
  ['BY', 'Belarus', '+375', 'BYN'],
  ['BE', 'Belgium', '+32', 'EUR'],
  ['BZ', 'Belize', '+501', 'BZD'],
  ['BJ', 'Benin', '+229', 'XOF'],
  ['BT', 'Bhutan', '+975', 'BTN'],
  ['BO', 'Bolivia', '+591', 'BOB'],
  ['BA', 'Bosnia and Herzegovina', '+387', 'BAM'],
  ['BW', 'Botswana', '+267', 'BWP'],
  ['BR', 'Brazil', '+55', 'BRL'],
  ['BN', 'Brunei', '+673', 'BND'],
  ['BG', 'Bulgaria', '+359', 'BGN'],
  ['BF', 'Burkina Faso', '+226', 'XOF'],
  ['BI', 'Burundi', '+257', 'BIF'],
  ['CV', 'Cabo Verde', '+238', 'CVE'],
  ['KH', 'Cambodia', '+855', 'KHR'],
  ['CM', 'Cameroon', '+237', 'XAF'],
  ['CF', 'Central African Republic', '+236', 'XAF'],
  ['TD', 'Chad', '+235', 'XAF'],
  ['CL', 'Chile', '+56', 'CLP'],
  ['CN', 'China', '+86', 'CNY'],
  ['CO', 'Colombia', '+57', 'COP'],
  ['KM', 'Comoros', '+269', 'KMF'],
  ['CG', 'Congo', '+242', 'XAF'],
  ['CD', 'Congo (Democratic Republic)', '+243', 'CDF'],
  ['CR', 'Costa Rica', '+506', 'CRC'],
  ['CI', "Côte d'Ivoire", '+225', 'XOF'],
  ['HR', 'Croatia', '+385', 'EUR'],
  ['CU', 'Cuba', '+53', 'CUP'],
  ['CY', 'Cyprus', '+357', 'EUR'],
  ['CZ', 'Czechia', '+420', 'CZK'],
  ['DK', 'Denmark', '+45', 'DKK'],
  ['DJ', 'Djibouti', '+253', 'DJF'],
  ['DM', 'Dominica', '+1-767', 'XCD'],
  ['DO', 'Dominican Republic', '+1-809', 'DOP'],
  ['EC', 'Ecuador', '+593', 'USD'],
  ['SV', 'El Salvador', '+503', 'USD'],
  ['GQ', 'Equatorial Guinea', '+240', 'XAF'],
  ['ER', 'Eritrea', '+291', 'ERN'],
  ['EE', 'Estonia', '+372', 'EUR'],
  ['SZ', 'Eswatini', '+268', 'SZL'],
  ['ET', 'Ethiopia', '+251', 'ETB'],
  ['FJ', 'Fiji', '+679', 'FJD'],
  ['FI', 'Finland', '+358', 'EUR'],
  ['GA', 'Gabon', '+241', 'XAF'],
  ['GM', 'Gambia', '+220', 'GMD'],
  ['GE', 'Georgia', '+995', 'GEL'],
  ['GH', 'Ghana', '+233', 'GHS'],
  ['GR', 'Greece', '+30', 'EUR'],
  ['GD', 'Grenada', '+1-473', 'XCD'],
  ['GT', 'Guatemala', '+502', 'GTQ'],
  ['GN', 'Guinea', '+224', 'GNF'],
  ['GW', 'Guinea-Bissau', '+245', 'XOF'],
  ['GY', 'Guyana', '+592', 'GYD'],
  ['HT', 'Haiti', '+509', 'HTG'],
  ['HN', 'Honduras', '+504', 'HNL'],
  ['HK', 'Hong Kong', '+852', 'HKD'],
  ['HU', 'Hungary', '+36', 'HUF'],
  ['IS', 'Iceland', '+354', 'ISK'],
  ['IR', 'Iran', '+98', 'IRR'],
  ['IQ', 'Iraq', '+964', 'IQD'],
  ['IE', 'Ireland', '+353', 'EUR'],
  ['IL', 'Israel', '+972', 'ILS'],
  ['IT', 'Italy', '+39', 'EUR'],
  ['JM', 'Jamaica', '+1-876', 'JMD'],
  ['JP', 'Japan', '+81', 'JPY'],
  ['JO', 'Jordan', '+962', 'JOD'],
  ['KZ', 'Kazakhstan', '+7', 'KZT'],
  ['KE', 'Kenya', '+254', 'KES'],
  ['KI', 'Kiribati', '+686', 'AUD'],
  ['KP', 'North Korea', '+850', 'KPW'],
  ['KR', 'South Korea', '+82', 'KRW'],
  ['XK', 'Kosovo', '+383', 'EUR'],
  ['KG', 'Kyrgyzstan', '+996', 'KGS'],
  ['LA', 'Laos', '+856', 'LAK'],
  ['LV', 'Latvia', '+371', 'EUR'],
  ['LB', 'Lebanon', '+961', 'LBP'],
  ['LS', 'Lesotho', '+266', 'LSL'],
  ['LR', 'Liberia', '+231', 'LRD'],
  ['LY', 'Libya', '+218', 'LYD'],
  ['LI', 'Liechtenstein', '+423', 'CHF'],
  ['LT', 'Lithuania', '+370', 'EUR'],
  ['LU', 'Luxembourg', '+352', 'EUR'],
  ['MG', 'Madagascar', '+261', 'MGA'],
  ['MW', 'Malawi', '+265', 'MWK'],
  ['MV', 'Maldives', '+960', 'MVR'],
  ['ML', 'Mali', '+223', 'XOF'],
  ['MT', 'Malta', '+356', 'EUR'],
  ['MH', 'Marshall Islands', '+692', 'USD'],
  ['MR', 'Mauritania', '+222', 'MRU'],
  ['MU', 'Mauritius', '+230', 'MUR'],
  ['MX', 'Mexico', '+52', 'MXN'],
  ['FM', 'Micronesia', '+691', 'USD'],
  ['MD', 'Moldova', '+373', 'MDL'],
  ['MC', 'Monaco', '+377', 'EUR'],
  ['MN', 'Mongolia', '+976', 'MNT'],
  ['ME', 'Montenegro', '+382', 'EUR'],
  ['MA', 'Morocco', '+212', 'MAD'],
  ['MZ', 'Mozambique', '+258', 'MZN'],
  ['MM', 'Myanmar', '+95', 'MMK'],
  ['NA', 'Namibia', '+264', 'NAD'],
  ['NR', 'Nauru', '+674', 'AUD'],
  ['NP', 'Nepal', '+977', 'NPR'],
  ['NL', 'Netherlands', '+31', 'EUR'],
  ['NZ', 'New Zealand', '+64', 'NZD'],
  ['NI', 'Nicaragua', '+505', 'NIO'],
  ['NE', 'Niger', '+227', 'XOF'],
  ['NG', 'Nigeria', '+234', 'NGN'],
  ['MK', 'North Macedonia', '+389', 'MKD'],
  ['NO', 'Norway', '+47', 'NOK'],
  ['PW', 'Palau', '+680', 'USD'],
  ['PS', 'Palestine', '+970', 'ILS'],
  ['PA', 'Panama', '+507', 'PAB'],
  ['PG', 'Papua New Guinea', '+675', 'PGK'],
  ['PY', 'Paraguay', '+595', 'PYG'],
  ['PE', 'Peru', '+51', 'PEN'],
  ['PH', 'Philippines', '+63', 'PHP'],
  ['PL', 'Poland', '+48', 'PLN'],
  ['PT', 'Portugal', '+351', 'EUR'],
  ['RO', 'Romania', '+40', 'RON'],
  ['RU', 'Russia', '+7', 'RUB'],
  ['RW', 'Rwanda', '+250', 'RWF'],
  ['KN', 'Saint Kitts and Nevis', '+1-869', 'XCD'],
  ['LC', 'Saint Lucia', '+1-758', 'XCD'],
  ['VC', 'Saint Vincent and the Grenadines', '+1-784', 'XCD'],
  ['WS', 'Samoa', '+685', 'WST'],
  ['SM', 'San Marino', '+378', 'EUR'],
  ['ST', 'Sao Tome and Principe', '+239', 'STN'],
  ['SN', 'Senegal', '+221', 'XOF'],
  ['RS', 'Serbia', '+381', 'RSD'],
  ['SC', 'Seychelles', '+248', 'SCR'],
  ['SL', 'Sierra Leone', '+232', 'SLE'],
  ['SG', 'Singapore', '+65', 'SGD'],
  ['SK', 'Slovakia', '+421', 'EUR'],
  ['SI', 'Slovenia', '+386', 'EUR'],
  ['SB', 'Solomon Islands', '+677', 'SBD'],
  ['SO', 'Somalia', '+252', 'SOS'],
  ['ZA', 'South Africa', '+27', 'ZAR'],
  ['SS', 'South Sudan', '+211', 'SSP'],
  ['ES', 'Spain', '+34', 'EUR'],
  ['LK', 'Sri Lanka', '+94', 'LKR'],
  ['SD', 'Sudan', '+249', 'SDG'],
  ['SR', 'Suriname', '+597', 'SRD'],
  ['SE', 'Sweden', '+46', 'SEK'],
  ['CH', 'Switzerland', '+41', 'CHF'],
  ['SY', 'Syria', '+963', 'SYP'],
  ['TW', 'Taiwan', '+886', 'TWD'],
  ['TJ', 'Tajikistan', '+992', 'TJS'],
  ['TZ', 'Tanzania', '+255', 'TZS'],
  ['TH', 'Thailand', '+66', 'THB'],
  ['TL', 'Timor-Leste', '+670', 'USD'],
  ['TG', 'Togo', '+228', 'XOF'],
  ['TO', 'Tonga', '+676', 'TOP'],
  ['TT', 'Trinidad and Tobago', '+1-868', 'TTD'],
  ['TN', 'Tunisia', '+216', 'TND'],
  ['TM', 'Turkmenistan', '+993', 'TMT'],
  ['TV', 'Tuvalu', '+688', 'AUD'],
  ['UG', 'Uganda', '+256', 'UGX'],
  ['UA', 'Ukraine', '+380', 'UAH'],
  ['UY', 'Uruguay', '+598', 'UYU'],
  ['UZ', 'Uzbekistan', '+998', 'UZS'],
  ['VU', 'Vanuatu', '+678', 'VUV'],
  ['VA', 'Vatican City', '+379', 'EUR'],
  ['VE', 'Venezuela', '+58', 'VES'],
  ['VN', 'Vietnam', '+84', 'VND'],
  ['YE', 'Yemen', '+967', 'YER'],
  ['ZM', 'Zambia', '+260', 'ZMW'],
  ['ZW', 'Zimbabwe', '+263', 'ZWG'],
];

export const COUNTRY_CURRENCY_CATALOG: CountryCurrencyOption[] = RAW_COUNTRIES.map(
  ([countryCode, countryName, dialCode, currencyCode]) => {
    const meta = CURRENCY_METADATA[currencyCode] ?? {
      currencyName: currencyCode,
      symbol: currencyCode,
      displaySymbol: currencyCode,
      maxDecimals: 2,
      compactSymbol: false,
    };
    return {
      countryCode,
      countryName,
      dialCode,
      flag: countryCodeToFlag(countryCode),
      currencyCode,
      currencyName: meta.currencyName,
      symbol: meta.symbol,
      displaySymbol: meta.displaySymbol,
      maxDecimals: meta.maxDecimals,
      compactSymbol: meta.compactSymbol,
    };
  }
);

export const DEFAULT_COUNTRY_CODE = 'PK';
export const DEFAULT_CURRENCY_CODE = 'PKR';

const COUNTRY_BY_CODE = new Map<string, CountryCurrencyOption>(
  COUNTRY_CURRENCY_CATALOG.map((item) => [item.countryCode, item])
);

const CURRENCY_MAP = new Map<string, CurrencyCatalogItem>();
for (const item of COUNTRY_CURRENCY_CATALOG) {
  const existing = CURRENCY_MAP.get(item.currencyCode);
  const countryAssoc = {
    countryCode: item.countryCode,
    countryName: item.countryName,
    flag: item.flag,
  };
  if (existing) {
    existing.associatedCountries.push(countryAssoc);
  } else {
    CURRENCY_MAP.set(item.currencyCode, {
      currencyCode: item.currencyCode,
      currencyName: item.currencyName,
      symbol: item.symbol,
      displaySymbol: item.displaySymbol,
      maxDecimals: item.maxDecimals,
      compactSymbol: item.compactSymbol,
      associatedCountries: [countryAssoc],
    });
  }
}

export const SUPPORTED_CURRENCIES: CurrencyCatalogItem[] = Array.from(CURRENCY_MAP.values());

let activeCurrencyCode = DEFAULT_CURRENCY_CODE;
let activeCountryCode = DEFAULT_COUNTRY_CODE;

export function getCountryOption(countryCode?: string): CountryCurrencyOption {
  const normalized = (countryCode || '').trim().toUpperCase();
  return COUNTRY_BY_CODE.get(normalized) ?? COUNTRY_BY_CODE.get(DEFAULT_COUNTRY_CODE)!;
}

export function getCurrencyOption(currencyCode?: string): CurrencyCatalogItem {
  const normalized = (currencyCode || '').trim().toUpperCase();
  return CURRENCY_MAP.get(normalized) ?? CURRENCY_MAP.get(DEFAULT_CURRENCY_CODE)!;
}

export function getCurrencyCodeForCountry(countryCode?: string): string {
  return getCountryOption(countryCode).currencyCode;
}

export function detectDefaultCountryCode(): string {
  if (typeof navigator === 'undefined') return DEFAULT_COUNTRY_CODE;
  const candidates: string[] = [];
  if (Array.isArray(navigator.languages)) candidates.push(...navigator.languages);
  if (navigator.language) candidates.push(navigator.language);

  for (const tag of candidates) {
    if (!tag) continue;
    const parts = tag.split(/[-_]/);
    if (parts.length >= 2) {
      const region = parts[1].toUpperCase();
      if (COUNTRY_BY_CODE.has(region)) {
        return region;
      }
    }
  }
  return DEFAULT_COUNTRY_CODE;
}

export function setActiveCurrencyAndCountry(currencyCode?: string, countryCode?: string): void {
  const resolvedCountry = countryCode
    ? getCountryOption(countryCode)
    : getCountryOption(activeCountryCode);
  activeCountryCode = resolvedCountry.countryCode;

  const resolvedCurrency = currencyCode
    ? getCurrencyOption(currencyCode)
    : getCurrencyOption(resolvedCountry.currencyCode);
  activeCurrencyCode = resolvedCurrency.currencyCode;
}

export function getActiveCountryCode(): string {
  return activeCountryCode;
}

export function getActiveCurrencyCode(): string {
  return activeCurrencyCode;
}

export function getCurrencyPrefix(currencyCode?: string): string {
  return getCurrencyOption(currencyCode ?? activeCurrencyCode).symbol;
}

function joinCurrencyPrefix(
  option: Pick<CurrencyCatalogItem, 'symbol' | 'compactSymbol'>,
  formattedNumber: string,
  sign = ''
): string {
  const spacer = option.compactSymbol ? '' : ' ';
  return `${sign}${option.symbol}${spacer}${formattedNumber}`;
}

/**
 * Formats an unsigned / non-negative amount with the single active currency prefix.
 * Never repeats prefixes (e.g. "PKR 50,000", "$50,000", "£50,000", "SAR 50,000", "AED 50,000").
 */
export function formatCurrency(amount: number, currencyCode?: string): string {
  const option = getCurrencyOption(currencyCode ?? activeCurrencyCode);
  if (!Number.isFinite(amount)) {
    return joinCurrencyPrefix(option, '0');
  }
  const safe = Math.max(0, amount);
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: option.maxDecimals,
  }).format(safe);
  return joinCurrencyPrefix(option, formatted);
}

/**
 * Formats a signed amount cleanly with a leading minus when negative.
 */
export function formatSignedCurrency(amount: number, currencyCode?: string): string {
  const option = getCurrencyOption(currencyCode ?? activeCurrencyCode);
  if (!Number.isFinite(amount)) {
    return joinCurrencyPrefix(option, '0');
  }
  const sign = amount < 0 ? '-' : '';
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: option.maxDecimals,
  }).format(Math.abs(amount));
  return joinCurrencyPrefix(option, formatted, sign);
}

/**
 * Compact axis label formatter for charts (e.g. "$100k", "PKR 1.5M", "PKR 2.4B").
 */
export function formatCompactCurrency(amount: number, currencyCode?: string): string {
  const option = getCurrencyOption(currencyCode ?? activeCurrencyCode);
  if (!Number.isFinite(amount)) {
    return joinCurrencyPrefix(option, '0');
  }
  const abs = Math.abs(Math.round(amount));
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    const compact = `${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
    return joinCurrencyPrefix(option, compact, sign);
  }
  if (abs >= 1_000_000) {
    const compact = `${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    return joinCurrencyPrefix(option, compact, sign);
  }
  if (abs >= 100_000) {
    const compact = `${Math.round(abs / 1_000)}k`;
    return joinCurrencyPrefix(option, compact, sign);
  }
  return joinCurrencyPrefix(option, abs.toLocaleString('en-US'), sign);
}

/**
 * Masked balance placeholder matching the active currency (e.g. "PKR ****", "$****").
 */
export function formatMaskedCurrency(currencyCode?: string): string {
  const option = getCurrencyOption(currencyCode ?? activeCurrencyCode);
  return joinCurrencyPrefix(option, '****');
}

/**
 * Adapts static localized field labels that mention "(PKR)" or "(روپے)"
 * to display the currently active currency code cleanly across all 10 languages.
 */
export function withActiveCurrencyLabel(label: string, currencyCode?: string): string {
  const code = getCurrencyOption(currencyCode ?? activeCurrencyCode).currencyCode;
  if (code === 'PKR') {
    return label;
  }
  return label
    .replace(/\(PKR\)/gi, `(${code})`)
    .replace(/\(روپے\)/g, `(${code})`);
}
