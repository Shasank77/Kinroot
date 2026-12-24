/** Best guesses for setting up a household, from the phone's time zone and region. People can change them. */
import type { AU_STATES } from './memberInput';
import { COUNTRIES, OTHER_COUNTRY } from './moneySettings';

type AuState = (typeof AU_STATES)[number];

const ZONE_COUNTRY: Record<string, string> = {
  'Pacific/Auckland': 'NZ',
  'Pacific/Chatham': 'NZ',
  'Europe/London': 'GB',
  'Europe/Belfast': 'GB',
  'Europe/Dublin': 'IE',
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Kathmandu': 'NP',
  'Asia/Katmandu': 'NP',
  'Asia/Singapore': 'SG',
};

const ZONE_STATE: Record<string, AuState> = {
  'Australia/Adelaide': 'SA',
  'Australia/Broken_Hill': 'NSW',
  'Australia/Brisbane': 'QLD',
  'Australia/Canberra': 'ACT',
  'Australia/Darwin': 'NT',
  'Australia/Eucla': 'WA',
  'Australia/Hobart': 'TAS',
  'Australia/Lindeman': 'QLD',
  'Australia/Melbourne': 'VIC',
  'Australia/Perth': 'WA',
};

/** Where someone is comes before the region their phone is set to, which many people never change. */
export function guessCountry(timeZone: string, locale: string): string {
  if (timeZone.startsWith('Australia/')) return 'AU';
  if (ZONE_COUNTRY[timeZone]) return ZONE_COUNTRY[timeZone];
  const region = /[-_]([A-Z]{2})\b/.exec(locale)?.[1];
  // The United States and Canada share their zones, so the region decides.
  if (/^(America|Pacific)\//.test(timeZone) && (region === 'US' || region === 'CA')) return region;
  if (timeZone === 'UTC' && COUNTRIES.some((c) => c.code === region)) return region!;
  return OTHER_COUNTRY;
}

export function guessState(timeZone: string): AuState {
  return ZONE_STATE[timeZone] ?? 'NSW';
}
