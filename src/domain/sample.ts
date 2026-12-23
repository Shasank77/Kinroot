/**
 * Sample household shown before the backend is set up, matching the
 * Kinroot screen designs. Replaced by real data feature by feature.
 */
import { palette } from '@/theme/tokens';

import type { MemberKind } from './members';

export interface SampleMember {
  id: string;
  name: string;
  kind: MemberKind;
  colour: string;
}

export const sampleMembers: SampleMember[] = [
  { id: 'm1', name: 'Sam', kind: 'adult', colour: palette.teal700 },
  { id: 'm2', name: 'Priya', kind: 'adult', colour: palette.violet500 },
  { id: 'm3', name: 'Mia', kind: 'kid', colour: palette.amber500 },
  { id: 'm4', name: 'Leo', kind: 'teen', colour: palette.sky500 },
  { id: 'm5', name: 'Biscuit', kind: 'pet', colour: palette.coral500 },
];

export const sampleWork = [
  { job: 'Harbour St bathroom', kind: 'Site visit', time: '7:00 to 11:00 am', amount: 'A$320 fixed' },
  { job: 'Corner Cafe', kind: 'Shift', time: '12:00 to 4:00 pm', amount: '4 h at A$29.50' },
];
