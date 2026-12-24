/** What deleting your account does to one household you are in. */
export interface DeletionPreview {
  householdId: string;
  householdName: string;
  /** True when you are the last adult, so the whole household goes. */
  deletesHousehold: boolean;
  otherAdults: number;
  /** Teens with their own sign-in, who would lose the household too. */
  teensWithLogin: number;
  /** Kids, pets and others without a sign-in. */
  dependents: number;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** The confirmation text shown before someone leaves their household. */
export function leaveMessage(preview: DeletionPreview, isPrimary: boolean): string {
  const lines: string[] = [];
  if (preview.deletesHousehold) {
    const people = whoGoes(preview);
    lines.push(
      `You are the last adult in ${preview.householdName}, so the whole household is deleted` +
        (people ? `, including ${people} and everything you planned. This can’t be undone.` : ', with everything you planned. This can’t be undone.'),
    );
  } else {
    lines.push(`${preview.householdName} stays for everyone else, and your name comes off its plans. Tasks given only to you are deleted.`);
    if (isPrimary) lines.push('You are the primary account holder, so another adult takes over. You can choose who first, in Manage users.');
    lines.push('To come back, you need a new invitation.');
  }
  lines.push('Your jobs, pay, work log and My Health stay yours, and come along when you join or start another household.');
  return lines.join('\n\n');
}

function whoGoes(p: DeletionPreview): string {
  const people: string[] = [];
  if (p.dependents > 0) people.push(plural(p.dependents, 'dependent', 'dependents'));
  if (p.teensWithLogin > 0) people.push(plural(p.teensWithLogin, 'teen with their own sign-in', 'teens with their own sign-in'));
  return people.join(' and ');
}

/** The confirmation text shown before an account is deleted. */
export function deletionMessage(previews: DeletionPreview[]): string {
  const lines = ['Your profile, jobs, work log, calendar links and plan are deleted straight away. This can’t be undone.'];
  for (const p of previews) {
    if (p.deletesHousehold) {
      const people = whoGoes(p);
      lines.push(
        `You are the last adult in ${p.householdName}, so the whole household is deleted too` +
          (people ? `, including ${people}.` : '.'),
      );
      if (p.teensWithLogin > 0) lines.push('Teens lose access to the household. Their own sign-in stays, with nothing in it.');
    } else {
      lines.push(`${p.householdName} stays for the ${p.otherAdults === 1 ? 'other adult' : 'other adults'}, with its shared events, lists and dependents.`);
    }
  }
  return lines.join('\n\n');
}
