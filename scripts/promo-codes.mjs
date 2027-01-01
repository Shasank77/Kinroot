#!/usr/bin/env node
/**
 * Turns a private list of promo codes into SQL that loads them into
 * Supabase as hashes, so the codes themselves never go into the repo or
 * the database.
 *
 *   node scripts/promo-codes.mjs codes.csv > load-promo-codes.sql
 *   node scripts/promo-codes.mjs codes.csv --ends-on 2027-04-30 --batch "early testers"
 *   node scripts/promo-codes.mjs codes.csv --months 3 --valid-until 2027-06-30 --batch "later batch"
 *
 * --ends-on gives Pro until the end of that day (Sydney time) for everyone,
 * and the codes can't be used after it. Without it, each code gives --months
 * from when its Pro starts.
 *
 * codes.csv: one code per line, or a CSV whose first column is the code
 * (a header row is skipped). Paste the output into the Supabase SQL editor
 * and run it. Running it twice is safe: codes already loaded are skipped.
 * Keep codes.csv and the output out of git (both are in .gitignore).
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--') && !args[args.indexOf(a) - 1]?.startsWith('--'));
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1] : fallback;
};

if (!file) {
  console.error('Usage: node scripts/promo-codes.mjs codes.csv [--ends-on 2027-04-30 | --months 3] [--valid-until 2027-06-30] [--batch "early testers"]');
  process.exit(1);
}

const months = Number(option('months', '3'));
const endsOn = option('ends-on', null);
if (endsOn !== null && !/^\d{4}-\d{2}-\d{2}$/.test(endsOn)) throw new Error('--ends-on must look like 2027-04-30');
const validUntil = option('valid-until', endsOn ?? '2027-06-30');
const batch = option('batch', 'early testers');
if (!Number.isInteger(months) || months < 1 || months > 24) throw new Error('--months must be 1 to 24');
if (!/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) throw new Error('--valid-until must look like 2027-06-30');
if (endsOn !== null && validUntil > endsOn) throw new Error('--valid-until can\'t be after --ends-on');
// Sydney is on standard time (+10) from early April to early October and daylight time (+11) otherwise. This rule treats all of April to September as +10, which is close enough for an end-of-day date away from the first days of April and October.
const sydneyEnd = (day) => `${day} 23:59:59${Number(day.slice(5, 7)) >= 4 && Number(day.slice(5, 7)) <= 9 ? '+10' : '+11'}`;

export function normalise(code) {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

const codes = readFileSync(file, 'utf8')
  .split(/\r?\n/)
  .map((line) => normalise(line.split(',')[0] ?? ''))
  .filter((code) => /^KIN[A-Z0-9]{8}$/.test(code));

if (codes.length === 0) throw new Error('No codes like KIN-ABCD-2345 found in the file');

const quote = (text) => `'${text.replace(/'/g, "''")}'`;
const rows = codes.map(
  (code) =>
    `  (${quote(createHash('sha256').update(code, 'utf8').digest('hex'))}, 'pro', ${months}, ${quote(sydneyEnd(validUntil))}, ${endsOn ? quote(sydneyEnd(endsOn)) : 'null'}, ${quote(batch)})`,
);

console.log(
  endsOn
    ? `-- ${codes.length} promo codes, Pro until the end of ${endsOn} (Sydney) for everyone, redeemable until ${validUntil}.`
    : `-- ${codes.length} promo codes, ${months} months of Pro each, redeemable until ${validUntil}.`,
);
console.log('insert into private.promo_codes (code_hash, plan, months, valid_until, ends_at, batch) values');
console.log(rows.join(',\n'));
console.log('on conflict (code_hash) do nothing;');
