export interface WorldCurrencyOption {
  code: string;
  symbol: string;
  name: string;
  countryHint: string;
  ratePerUsd: number;
}

export const WORLD_CURRENCIES: WorldCurrencyOption[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', countryHint: 'United States / International', ratePerUsd: 1 },
  { code: 'GBP', symbol: '£', name: 'British Pound Sterling', countryHint: 'United Kingdom', ratePerUsd: 0.79 },
  { code: 'EUR', symbol: '€', name: 'Euro', countryHint: 'Europe (DE, FR, NL, ES, IT, IE, BE)', ratePerUsd: 0.92 },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', countryHint: 'Canada', ratePerUsd: 1.38 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', countryHint: 'Australia', ratePerUsd: 1.54 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', countryHint: 'Singapore', ratePerUsd: 1.34 },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', countryHint: 'New Zealand', ratePerUsd: 1.67 },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', countryHint: 'United Arab Emirates', ratePerUsd: 3.67 },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal', countryHint: 'Saudi Arabia', ratePerUsd: 3.75 },
  { code: 'QAR', symbol: 'QAR', name: 'Qatari Riyal', countryHint: 'Qatar', ratePerUsd: 3.64 },
  { code: 'KWD', symbol: 'KWD', name: 'Kuwaiti Dinar', countryHint: 'Kuwait', ratePerUsd: 0.31 },
  { code: 'OMR', symbol: 'OMR', name: 'Omani Rial', countryHint: 'Oman', ratePerUsd: 0.385 },
  { code: 'BHD', symbol: 'BHD', name: 'Bahraini Dinar', countryHint: 'Bahrain', ratePerUsd: 0.376 },
  { code: 'JOD', symbol: 'JOD', name: 'Jordanian Dinar', countryHint: 'Jordan', ratePerUsd: 0.71 },
  { code: 'PKR', symbol: 'Rs.', name: 'Pakistani Rupee', countryHint: 'Pakistan', ratePerUsd: 278 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', countryHint: 'India', ratePerUsd: 84 },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', countryHint: 'Malaysia', ratePerUsd: 4.45 },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', countryHint: 'Indonesia', ratePerUsd: 15800 },
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', countryHint: 'Bangladesh', ratePerUsd: 119 },
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira', countryHint: 'Turkey', ratePerUsd: 34.5 },
  { code: 'EGP', symbol: 'EGP', name: 'Egyptian Pound', countryHint: 'Egypt', ratePerUsd: 49 },
  { code: 'MAD', symbol: 'MAD', name: 'Moroccan Dirham', countryHint: 'Morocco', ratePerUsd: 9.9 },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', countryHint: 'South Africa', ratePerUsd: 18.1 },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', countryHint: 'Nigeria', ratePerUsd: 1620 },
  { code: 'KES', symbol: 'KES', name: 'Kenyan Shilling', countryHint: 'Kenya', ratePerUsd: 129 },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', countryHint: 'Switzerland', ratePerUsd: 0.88 },
  { code: 'SEK', symbol: 'kr', name: 'Swedish Krona', countryHint: 'Sweden', ratePerUsd: 10.6 },
  { code: 'NOK', symbol: 'kr', name: 'Norwegian Krone', countryHint: 'Norway', ratePerUsd: 10.9 },
  { code: 'DKK', symbol: 'kr', name: 'Danish Krone', countryHint: 'Denmark', ratePerUsd: 6.88 },
  { code: 'PLN', symbol: 'zł', name: 'Polish Zloty', countryHint: 'Poland', ratePerUsd: 4.02 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', countryHint: 'Japan', ratePerUsd: 153 },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', countryHint: 'China', ratePerUsd: 7.22 },
  { code: 'KRW', symbol: '₩', name: 'South Korean Won', countryHint: 'South Korea', ratePerUsd: 1385 },
  { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar', countryHint: 'Hong Kong', ratePerUsd: 7.78 },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', countryHint: 'Thailand', ratePerUsd: 34.4 },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', countryHint: 'Philippines', ratePerUsd: 58.2 },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', countryHint: 'Brazil', ratePerUsd: 5.75 },
  { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso', countryHint: 'Mexico', ratePerUsd: 20.1 },
  { code: 'BWP', symbol: 'P', name: 'Botswana Pula', countryHint: 'Botswana', ratePerUsd: 13.5 },
  { code: 'BND', symbol: 'B$', name: 'Brunei Dollar', countryHint: 'Brunei', ratePerUsd: 1.34 },
];

const COUNTRY_TO_CURRENCY: Record<string, string> = {
  'united states': 'USD',
  usa: 'USD',
  'united kingdom': 'GBP',
  uk: 'GBP',
  canada: 'CAD',
  australia: 'AUD',
  singapore: 'SGD',
  'new zealand': 'NZD',
  'united arab emirates': 'AED',
  uae: 'AED',
  'saudi arabia': 'SAR',
  qatar: 'QAR',
  kuwait: 'KWD',
  oman: 'OMR',
  bahrain: 'BHD',
  jordan: 'JOD',
  pakistan: 'PKR',
  india: 'INR',
  malaysia: 'MYR',
  indonesia: 'IDR',
  bangladesh: 'BDT',
  turkey: 'TRY',
  egypt: 'EGP',
  morocco: 'MAD',
  'south africa': 'ZAR',
  nigeria: 'NGN',
  kenya: 'KES',
  switzerland: 'CHF',
  sweden: 'SEK',
  norway: 'NOK',
  denmark: 'DKK',
  poland: 'PLN',
  germany: 'EUR',
  france: 'EUR',
  netherlands: 'EUR',
  spain: 'EUR',
  italy: 'EUR',
  ireland: 'EUR',
  belgium: 'EUR',
  austria: 'EUR',
  japan: 'JPY',
  china: 'CNY',
  'south korea': 'KRW',
  'hong kong': 'HKD',
  brunei: 'BND',
};

export function findCurrencyOption(code?: string): WorldCurrencyOption {
  const upper = (code || 'USD').trim().toUpperCase();
  return WORLD_CURRENCIES.find((c) => c.code === upper) || WORLD_CURRENCIES[0];
}

export function inferCurrencyForCountry(country?: string): string {
  const key = (country || '').trim().toLowerCase();
  if (!key) return 'USD';
  for (const [pattern, cur] of Object.entries(COUNTRY_TO_CURRENCY)) {
    if (key.includes(pattern)) return cur;
  }
  return 'USD';
}

export function convertUsdToCurrency(amountUsd: number, currencyCode?: string): number {
  const opt = findCurrencyOption(currencyCode);
  const val = amountUsd * opt.ratePerUsd;
  if (opt.ratePerUsd < 1) return Math.round(val * 100) / 100;
  if (opt.ratePerUsd >= 100) return Math.round(val);
  return Math.round(val * 100) / 100;
}

export function convertCurrencyToUsd(amountLocal: number, currencyCode?: string): number {
  const opt = findCurrencyOption(currencyCode);
  if (!opt.ratePerUsd) return Math.round(amountLocal);
  return Math.max(1, Math.round(amountLocal / opt.ratePerUsd));
}

export const convertLocalToUsd = convertCurrencyToUsd;

export function formatCurrencyAmount(amount: number, currencyCode?: string): string {
  const opt = findCurrencyOption(currencyCode);
  const formatted =
    opt.ratePerUsd < 1 || (!Number.isInteger(amount) && opt.ratePerUsd < 50)
      ? amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : Math.round(amount).toLocaleString('en-US');
  return `${opt.symbol} ${formatted} ${opt.code}`;
}
