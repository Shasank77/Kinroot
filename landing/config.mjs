// The web address and support email, in one place for every public page.
// Set EXPO_PUBLIC_SITE_URL and EXPO_PUBLIC_SUPPORT_EMAIL where the app is built
// (Expo > Environment variables, or .env) to change them. search.json holds what is
// used until then.
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const search = JSON.parse(readFileSync(new URL('./search.json', import.meta.url), 'utf8'));

// Expo reads these files by itself; a plain script has to ask.
const files = ['.env', '.env.local'].filter((path) => existsSync(path)).map((path) => parseEnv(readFileSync(path, 'utf8')));
const settings = Object.assign({}, ...files, process.env);

export const SITE_URL = (settings.EXPO_PUBLIC_SITE_URL?.trim() || search.siteUrl).replace(/\/+$/, '');
export const SUPPORT_EMAIL = settings.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || search.supportEmail;
export const HOME = search.home;

export const STUDIO_URL = 'https://gurkstudio.com.au';
export const ABOUT_URL = `${STUDIO_URL}/kinroot/`;
export const PRIVACY_URL = `${STUDIO_URL}/kinroot/privacy/`;
export const DELETE_URL = `${STUDIO_URL}/kinroot/delete-account/`;
export const SHARE_IMAGE = `${SITE_URL}/landing/share.png`;
