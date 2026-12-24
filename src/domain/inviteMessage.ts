interface Invite {
  code: string;
  /** The only address the invite is for, if it was made out to one. */
  email: string | null;
  /** Where Kinroot's web app is, or null when it isn't known. */
  webAddress: string | null;
}

/** The message someone sends with an invitation. It's often all the other person has to go on. */
export function inviteMessage({ code, email, webAddress }: Invite): string {
  const steps = [
    webAddress ? `Open ${webAddress}` : 'Open the Kinroot app.',
    ...(webAddress ? ['On an iPhone, tap Share, then Add to Home Screen, and open Kinroot from its icon.'] : []),
    `Tap "I have an invitation code" and enter ${code}`,
    ...(email ? [`Sign up with ${email}`] : []),
  ];
  return ['Join our household on Kinroot.', ...steps.map((step, i) => `${i + 1}. ${step}`)].join('\n');
}
