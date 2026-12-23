/** Who can be in a household, and what each kind of member may do. */

export type MemberKind = 'adult' | 'teen' | 'kid' | 'pet' | 'other';

export const MEMBER_KINDS: { kind: MemberKind; label: string; canLogIn: boolean }[] = [
  { kind: 'adult', label: 'Adult', canLogIn: true },
  { kind: 'teen', label: 'Teen', canLogIn: true },
  { kind: 'kid', label: 'Kid', canLogIn: false },
  { kind: 'pet', label: 'Pet', canLogIn: false },
  { kind: 'other', label: 'Someone you look after', canLogIn: false },
];

/** Everyone but adults counts toward the plan's dependent limit. */
export function isDependent(kind: MemberKind): boolean {
  return kind !== 'adult';
}

/** Adults edit everything shared; teens edit only their own items. */
export function canEditItem(editor: MemberKind, editorId: string, itemMemberId: string | null): boolean {
  if (editor === 'adult') return true;
  if (editor === 'teen') return itemMemberId === editorId;
  return false;
}
