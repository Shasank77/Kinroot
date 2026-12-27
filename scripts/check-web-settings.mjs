// Stops a web build that people couldn't sign in to. Run by the
// Publish web app workflow: node scripts/check-web-settings.mjs .env.local
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const values = parseEnv(readFileSync(process.argv[2], 'utf8'));
const url = values.EXPO_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '');
const key = values.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

function stop(message) {
  console.log(`::error::${message}`);
  process.exit(1);
}

function isSecretKey(value) {
  if (value.startsWith('sb_secret_')) return true;
  try {
    return JSON.parse(Buffer.from(value.split('.')[1], 'base64url').toString()).role === 'service_role';
  } catch {
    return false;
  }
}

if (!url || !key) {
  stop(
    'In Expo, open the kinroot project > Environment variables, and add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY for the preview environment. Choose Plain text or Sensitive, not Secret.',
  );
}
if (!/^https:\/\//.test(url)) stop('EXPO_PUBLIC_SUPABASE_URL in Expo should start with https://.');
// Supabase also shows this address with /rest/v1 on the end, which breaks sign-in.
if (!URL.canParse(url) || new URL(url).pathname !== '/') {
  stop('EXPO_PUBLIC_SUPABASE_URL in Expo should end with .supabase.co. Delete anything after that, such as /rest/v1/.');
}

// This key ends up inside the web app, where anyone can read it. The secret one skips every privacy rule.
if (isSecretKey(key)) {
  stop(
    'EXPO_PUBLIC_SUPABASE_ANON_KEY in Expo holds the secret key (service_role or sb_secret). Replace it with the anon or publishable key now, and make a new secret key in Supabase > Project Settings > API Keys.',
  );
}

if (!values.EXPO_PUBLIC_SUPPORT_EMAIL?.trim()) {
  console.log("::warning::EXPO_PUBLIC_SUPPORT_EMAIL isn't set in Expo, so the app shows hello@gurkstudio.com.au. Add it when Kinroot's own address is ready.");
}

let response;
try {
  response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, signal: AbortSignal.timeout(20_000) });
} catch {
  stop("Can't reach Supabase. Check EXPO_PUBLIC_SUPABASE_URL in Expo, and that the Supabase project isn't paused.");
}
if (response.status === 401 || response.status === 403) {
  stop("Supabase doesn't accept the key. Copy EXPO_PUBLIC_SUPABASE_ANON_KEY into Expo again.");
}
if (!response.ok) stop(`Supabase answered with an error (${response.status}). Check that the project isn't paused.`);

const settings = await response.json().catch(() => stop("EXPO_PUBLIC_SUPABASE_URL in Expo isn't a Supabase project address."));
if (!settings.external?.email) stop('Turn on Email in Supabase > Authentication > Providers.');
if (settings.disable_signup) stop('Turn on new sign-ups in Supabase > Authentication, or nobody new can join.');
console.log('Supabase settings are ready.');
