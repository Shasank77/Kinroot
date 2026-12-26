/** The example day on the welcome page. */
import { estimateTax } from './tax';

const HOURLY_RATE = 38;
const WEEKLY_HOURS = 38;
const SHIFT_HOURS = 7.5;

export const SAMPLE_DAY_BASIS = `Example: $${HOURLY_RATE} an hour, full time, with Australian tax.`;

/** What the example shift leaves after tax, in whole dollars, from the same estimate the Work page uses. */
export function sampleTakeHome(): number {
  const pay = { employer: HOURLY_RATE * WEEKLY_HOURS * 52, client: 0 };
  const { averageRate } = estimateTax('AU', pay, { filing: 'single', otherPay: 0, deductions: 0 }, 2026);
  return Math.round(HOURLY_RATE * SHIFT_HOURS * (1 - averageRate));
}
