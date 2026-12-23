#!/usr/bin/env node
/**
 * Turns a private list of promo codes into SQL that loads them into
 * Supabase as hashes, so the codes themselves never go into the repo or
 * the database.
 *
 *   node scripts/promo-codes.mjs codes.csv > load-promo-codes.sql
 *   node scripts/promo-codes.mjs codes.csv --months 3 --valid-until 2027-06-30 --batch "early testers"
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
  console.error('Usage: node scripts/promo-codes.mjs codes.csv [--months 3] [--valid-until 2027-06-30] [--batch "early testers"]');
  process.exit(1);
}

const months = Number(option('months', '3'));
const validUntil = option('valid-until', '2027-06-30');
const batch = option('batch', 'early testers');
if (!Number.isInteger(months) || months < 1 || months > 24) throw new Error('--months must be 1 to 24');
if (!/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) throw new Error('--valid-until must look like 2027-06-30');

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
    `  (${quote(createHash('sha256').update(code, 'utf8').digest('hex'))}, 'pro', ${months}, ${quote(`${validUntil} 23:59:59+10`)}, ${quote(batch)})`,
);

console.log(`-- ${codes.length} promo codes, ${months} months of Pro each, redeemable until ${validUntil}.`);
console.log('insert into private.promo_codes (code_hash, plan, months, valid_until, batch) values');
console.log(rows.join(',\n'));
console.log('on conflict (code_hash) do nothing;');
