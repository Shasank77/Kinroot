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

/** The confirmation text shown before an account is deleted. */
export function deletionMessage(previews: DeletionPreview[]): string {
  const lines = ['Your profile, jobs, work log, calendar links and plan are deleted straight away. This can’t be undone.'];
  for (const p of previews) {
    if (p.deletesHousehold) {
      const people: string[] = [];
      if (p.dependents > 0) people.push(plural(p.dependents, 'dependent', 'dependents'));
      if (p.teensWithLogin > 0) people.push(plural(p.teensWithLogin, 'teen with their own sign-in', 'teens with their own sign-in'));
      lines.push(
        `You are the last adult in ${p.householdName}, so the whole household is deleted too` +
          (people.length ? `, including ${people.join(' and ')}.` : '.'),
      );
      if (p.teensWithLogin > 0) lines.push('Teens lose access to the household. Their own sign-in stays, with nothing in it.');
    } else {
      lines.push(`${p.householdName} stays for the ${p.otherAdults === 1 ? 'other adult' : 'other adults'}, with its shared events, lists and dependents.`);
    }
  }
  return lines.join('\n\n');
}
