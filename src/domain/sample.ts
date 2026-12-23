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

export const sampleTimeline = [
  { time: '7:00 am', title: 'Site visit: Harbour St bathroom', who: 'm1' },
  { time: '8:30 am', title: 'Daycare drop-off', who: 'm3', helper: 'm2' },
  { time: '12:00 pm', title: 'Cafe shift (12 to 4)', who: 'm1' },
  { time: '4:30 pm', title: 'Football training', who: 'm4', helper: 'm1' },
  { time: '6:00 pm', title: 'Walk Biscuit', who: 'm5', helper: 'm4' },
];

export const sampleWork = [
  { job: 'Harbour St bathroom', kind: 'Site visit', time: '7:00 to 11:00 am', amount: 'A$320 fixed' },
  { job: 'Corner Cafe', kind: 'Shift', time: '12:00 to 4:00 pm', amount: '4 h at A$29.50' },
];
