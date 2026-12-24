/** Rules for the login pages, with no UI: error wording and what is carried through sign-in. */
import { normaliseEmail } from './access';
import { isValidInviteCode, normaliseInviteCode } from './memberInput';

/** What to say when Supabase won't send a sign-in code. */
export function sendCodeMessage(errorCode: string | undefined, createAccount: boolean): string {
  switch (errorCode) {
    case 'otp_disabled':
    case 'user_not_found':
      // Signing in never makes an account, so this email doesn't have one yet.
      if (!createAccount) return 'There is no Kinroot account for this email yet. Check the address, or create an account.';
      break;
    case 'signup_disabled':
      return 'New accounts are closed at the moment.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many codes were asked for. Wait a minute, then try again.';
  }
  return 'We could not send the code. Check the email address and try again.';
}

/** Supabase sends codes of 6 to 10 digits. The length is a setting of the project, and new projects often start at 8. */
const CODE_MIN_LENGTH = 6;
const CODE_MAX_LENGTH = 10;

/** Keeps the digits of what someone typed or pasted. */
export function cleanCode(text: string): string {
  return text.replace(/\D/g, '').slice(0, CODE_MAX_LENGTH);
}

export function isCompleteCode(code: string): boolean {
  return code.length >= CODE_MIN_LENGTH && code.length <= CODE_MAX_LENGTH;
}

/** The login pages that email a code. */
export type CodePage = 'sign-in' | 'sign-up' | 'join';

/** A code on its way to someone, so the page asking for it comes back if the app restarts. */
export interface SentCode {
  page: CodePage;
  email: string;
  sentAt: number;
}

/** Codes stop working after an hour. */
export const SENT_CODE_MAX_AGE = 3_600_000;

const CODE_PAGES: readonly unknown[] = ['sign-in', 'sign-up', 'join'] satisfies CodePage[];

export function parseSentCode(raw: string | null, now: number): SentCode | null {
  if (!raw) return null;
  let value: Partial<SentCode> | null;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || !value.page || !CODE_PAGES.includes(value.page)) return null;
  if (typeof value.email !== 'string' || typeof value.sentAt !== 'number') return null;
  if (now - value.sentAt > SENT_CODE_MAX_AGE) return null;
  return { page: value.page, email: value.email, sentAt: value.sentAt };
}

/** What someone typed before signing in, kept so setting up the household doesn't ask again. */
export interface PendingSetup {
  email: string;
  displayName: string;
  inviteCode: string | null;
  savedAt: number;
}

/** Invitation codes last 7 days, so there is no use keeping one for longer. */
export const PENDING_SETUP_MAX_AGE = 7 * 24 * 3_600_000;

/** Reads saved details back, but only for the person who typed them and while they are fresh. */
export function parsePendingSetup(raw: string | null, email: string | undefined, now: number): PendingSetup | null {
  if (!raw || !email) return null;
  let value: Partial<PendingSetup> | null;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value.email !== 'string' || typeof value.savedAt !== 'number') return null;
  if (normaliseEmail(value.email) !== normaliseEmail(email)) return null;
  if (now - value.savedAt > PENDING_SETUP_MAX_AGE) return null;
  const code = typeof value.inviteCode === 'string' ? value.inviteCode : '';
  return {
    email: value.email,
    displayName: typeof value.displayName === 'string' ? value.displayName : '',
    inviteCode: isValidInviteCode(code) ? normaliseInviteCode(code) : null,
    savedAt: value.savedAt,
  };
}
