import {
  WORLD_CURRENCIES,
  convertUsdToCurrency,
  findCurrencyOption,
  type WorldCurrencyOption,
} from '../data/worldCurrencies.ts';

export const COUNTRY_CODE_TO_CURRENCY: Record<string, string> = {
  US: 'USD',
  GB: 'GBP',
  UK: 'GBP',
  CA: 'CAD',
  SG: 'SGD',
  AU: 'AUD',
  NZ: 'NZD',
  // Europe (Eurozone)
  DE: 'EUR',
  FR: 'EUR',
  NL: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  IE: 'EUR',
  BE: 'EUR',
  AT: 'EUR',
  PT: 'EUR',
  FI: 'EUR',
  GR: 'EUR',
  LU: 'EUR',
  // Europe (Non-Euro)
  CH: 'CHF',
  SE: 'SEK',
  NO: 'NOK',
  DK: 'DKK',
  PL: 'PLN',
  TR: 'TRY',
  // Middle East & Asia-Pacific
  AE: 'AED',
  SA: 'SAR',
  QA: 'QAR',
  KW: 'KWD',
  OM: 'OMR',
  BH: 'BHD',
  JO: 'JOD',
  MY: 'MYR',
  ID: 'IDR',
  PK: 'PKR',
  IN: 'INR',
  BD: 'BDT',
  BN: 'BND',
  HK: 'HKD',
  JP: 'JPY',
  KR: 'KRW',
  EG: 'EGP',
  ZA: 'ZAR',
  NG: 'NGN',
  KE: 'KES',
};

const PRIORITY_CURRENCY_CODES = [
  'USD',
  'GBP',
  'CAD',
  'SGD',
  'AUD',
  'EUR',
  'AED',
  'SAR',
  'NZD',
  'CHF',
  'MYR',
  'PKR',
];

export function getOrderedWorldCurrencies(): WorldCurrencyOption[] {
  const prioritySet = new Set(PRIORITY_CURRENCY_CODES);
  const top: WorldCurrencyOption[] = [];
  for (const code of PRIORITY_CURRENCY_CODES) {
    const found = WORLD_CURRENCIES.find((c) => c.code === code);
    if (found) top.push(found);
  }
  const rest = WORLD_CURRENCIES.filter((c) => !prioritySet.has(c.code));
  return [...top, ...rest];
}

export function inferCurrencyFromCountryCode(countryCode?: string): string {
  const cc = (countryCode || '').trim().toUpperCase();
  if (!cc) return '';
  return COUNTRY_CODE_TO_CURRENCY[cc] || '';
}

export function inferCurrencyFromTimezone(timezone?: string): string {
  const tz = (timezone || '').trim().toLowerCase();
  if (!tz) return 'USD';
  if (tz.includes('london') || tz.includes('belfast') || tz.includes('europe/guernsey')) {
    return 'GBP';
  }
  if (tz.includes('singapore')) return 'SGD';
  if (
    tz.includes('toronto') ||
    tz.includes('vancouver') ||
    tz.includes('edmonton') ||
    tz.includes('winnipeg') ||
    tz.includes('montreal') ||
    tz.includes('halifax') ||
    tz.includes('calgary') ||
    tz.includes('canada')
  ) {
    return 'CAD';
  }
  if (
    tz.includes('australia') ||
    tz.includes('sydney') ||
    tz.includes('melbourne') ||
    tz.includes('perth') ||
    tz.includes('brisbane') ||
    tz.includes('adelaide')
  ) {
    return 'AUD';
  }
  if (tz.includes('auckland') || tz.includes('pacific/chatham')) return 'NZD';
  if (tz.includes('dubai') || tz.includes('muscat')) return tz.includes('muscat') ? 'OMR' : 'AED';
  if (tz.includes('riyadh')) return 'SAR';
  if (tz.includes('qatar')) return 'QAR';
  if (tz.includes('kuwait')) return 'KWD';
  if (tz.includes('bahrain')) return 'BHD';
  if (tz.includes('zurich')) return 'CHF';
  if (tz.includes('stockholm')) return 'SEK';
  if (tz.includes('oslo')) return 'NOK';
  if (tz.includes('copenhagen')) return 'DKK';
  if (tz.includes('warsaw')) return 'PLN';
  if (tz.includes('istanbul')) return 'TRY';
  if (tz.includes('kuala_lumpur')) return 'MYR';
  if (tz.includes('karachi')) return 'PKR';
  if (tz.includes('kolkata') || tz.includes('calcutta')) return 'INR';
  if (tz.includes('jakarta')) return 'IDR';
  if (
    tz.startsWith('europe/') &&
    !tz.includes('london') &&
    !tz.includes('moscow') &&
    !tz.includes('kyiv')
  ) {
    return 'EUR';
  }
  return 'USD';
}

export function getCurrencyDisplaySymbol(currencyCode: string): string {
  return findCurrencyOption(currencyCode).symbol;
}

export function formatSimplePrice(amount: number, currencyCode: string): string {
  const opt = findCurrencyOption(currencyCode);
  const needsDecimals = opt.ratePerUsd < 1 || (!Number.isInteger(amount) && opt.ratePerUsd < 50);
  const numStr = needsDecimals
    ? amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : Math.round(amount).toLocaleString('en-US');
  const needsSpace = opt.symbol.length > 2 && !opt.symbol.endsWith('$');
  return `${opt.symbol}${needsSpace ? ' ' : ''}${numStr}`;
}

export function resolveHourlyRateForCurrency(
  hourlyRatesByCurrency: Record<string, number> | undefined,
  currencyCode: string
): number {
  const code = (currencyCode || 'USD').trim().toUpperCase();
  const direct = hourlyRatesByCurrency?.[code];
  if (typeof direct === 'number' && Number.isFinite(direct) && direct > 0) {
    return direct;
  }
  const usdBase =
    typeof hourlyRatesByCurrency?.USD === 'number' && hourlyRatesByCurrency.USD > 0
      ? hourlyRatesByCurrency.USD
      : 15;
  if (code === 'USD') return usdBase;
  const converted = convertUsdToCurrency(usdBase, code);
  const opt = findCurrencyOption(code);
  return opt.ratePerUsd >= 10 ? Math.round(converted) : Math.round(converted);
}

const CURRENCY_OVERRIDE_STORAGE_KEY = 'alfurqan_manual_currency_v1';

export function readManualCurrencyOverride(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(CURRENCY_OVERRIDE_STORAGE_KEY);
    if (val && WORLD_CURRENCIES.some((c) => c.code === val)) {
      return val;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function saveManualCurrencyOverride(code: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CURRENCY_OVERRIDE_STORAGE_KEY, code.toUpperCase());
  } catch {
    // Ignore storage errors
  }
}
