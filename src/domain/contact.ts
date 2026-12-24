/** The contact form on the Help page. It writes an email for the person to send from their own email app. */
export type ContactTopic = 'question' | 'problem' | 'idea' | 'account';

export const CONTACT_TOPICS: { value: ContactTopic; label: string }[] = [
  { value: 'question', label: 'Question' },
  { value: 'problem', label: 'Something isn’t working' },
  { value: 'idea', label: 'Idea' },
  { value: 'account', label: 'Account or privacy' },
];

/** Some email apps cut off longer links. */
export const CONTACT_MAX_LENGTH = 1000;

/** A link that opens a new email with everything filled in. `about` says which app and version it came from. */
export function contactEmailUrl(to: string, topic: ContactTopic, message: string, about: string): string {
  const label = CONTACT_TOPICS.find((t) => t.value === topic)!.label;
  // Email links need CRLF line breaks (RFC 6068).
  const body = `${message.trim()}\n\n${about}`.replace(/\r?\n/g, '\r\n');
  return `mailto:${to}?subject=${encodeURIComponent(`Kinroot: ${label}`)}&body=${encodeURIComponent(body)}`;
}
