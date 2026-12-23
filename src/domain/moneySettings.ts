/** Where the person lives and the currency they're paid in, plus their tax details. */
import type { TaxDetails } from './tax';

export interface Country {
  code: string;
  label: string;
  currency: string;
}

export const COUNTRIES: Country[] = [
  { code: 'AU', label: 'Australia', currency: 'AUD' },
  { code: 'US', label: 'United States', currency: 'USD' },
  { code: 'NZ', label: 'New Zealand', currency: 'NZD' },
  { code: 'GB', label: 'United Kingdom', currency: 'GBP' },
  { code: 'IE', label: 'Ireland', currency: 'EUR' },
  { code: 'CA', label: 'Canada', currency: 'CAD' },
  { code: 'IN', label: 'India', currency: 'INR' },
  { code: 'NP', label: 'Nepal', currency: 'NPR' },
  { code: 'SG', label: 'Singapore', currency: 'SGD' },
];

/** Somewhere that isn't in the list. */
export const OTHER_COUNTRY = 'other';

const SYMBOLS: Record<string, string> = {
  AUD: 'A$',
  USD: 'US$',
  NZD: 'NZ$',
  GBP: '£',
  EUR: '€',
  CAD: 'C$',
  INR: '₹',
  NPR: 'Rs ',
  SGD: 'S$',
};

export const CURRENCIES = Object.keys(SYMBOLS);

export function currencySymbol(currency: string): string {
  return SYMBOLS[currency] ?? `${currency} `;
}

export interface MoneySettings extends TaxDetails {
  /** Null means the household's country. */
  country: string | null;
  /** Null means the country's own currency. */
  currency: string | null;
}

export const DEFAULT_MONEY_SETTINGS: MoneySettings = {
  country: null,
  currency: null,
  filing: 'single',
  otherPay: 0,
  deductions: 0,
};

/** Reads saved settings, falling back to the defaults for anything unexpected. */
export function parseMoneySettings(text: string | null): MoneySettings {
  if (!text) return DEFAULT_MONEY_SETTINGS;
  try {
    const value = (JSON.parse(text) ?? {}) as Partial<MoneySettings>;
    const amount = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);
    const known = value.country === OTHER_COUNTRY || COUNTRIES.some((c) => c.code === value.country);
    return {
      country: known ? (value.country as string) : null,
      currency: CURRENCIES.includes(value.currency as string) ? (value.currency as string) : null,
      filing: value.filing === 'married' || value.filing === 'head' ? value.filing : 'single',
      otherPay: amount(value.otherPay),
      deductions: amount(value.deductions),
    };
  } catch {
    return DEFAULT_MONEY_SETTINGS;
  }
}

/** The country and currency to use, filling in what the person hasn't chosen. */
export function resolveMoney(settings: MoneySettings, householdCountry = 'AU'): { country: string; currency: string } {
  const country = settings.country ?? householdCountry;
  return { country, currency: settings.currency ?? countryCurrency(country) ?? 'AUD' };
}

export function countryCurrency(country: string): string | undefined {
  return COUNTRIES.find((c) => c.code === country)?.currency;
}
