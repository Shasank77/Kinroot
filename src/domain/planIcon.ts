import type { TimelineItem } from './timeline';

/**
 * Words in a plan's name and the icon they stand for. The first line that fits
 * wins, so "Birthday dinner" gets a cake. A star stands for any ending.
 */
const WORDS = [
  ['birthday', 'birthday, bday'],
  ['party', 'party, wedding, anniversary, celebrat*, christmas, graduation'],
  ['tooth', 'dentist*, dental, orthodontist, teeth'],
  ['doctor', 'doctor*, dr, gp, hospital, medical, clinic, physio*, vaccin*, immunis*, check-up, checkup, specialist, pharmacy, medicine, blood test, x-ray'],
  ['pet', 'vet, dog*, cat, cats, puppy, kitten, pet, pets, feeding'],
  ['swim', 'swim*, pool'],
  ['football', 'soccer, football, futsal, footy'],
  ['basketball', 'basketball, netball'],
  ['cricket', 'cricket'],
  ['tennis', 'tennis, badminton, squash, pickleball'],
  ['dance', 'danc*, ballet, gymnast*'],
  ['bike', 'bike*, biking, cycl*, bicycle'],
  ['workout', 'gym, yoga, pilates, strength, workout*, weights'],
  ['activity', 'run, running, parkrun, jog*'],
  ['steps', 'walk*, hik*'],
  ['music', 'music, piano, guitar, violin, drum*, sing*, choir, concert, band'],
  ['art', 'art, arts, craft*, paint*, draw*'],
  ['book', 'homework, stud*, exam*, tutor*, library, reading'],
  ['school', 'school*, kindy, kinder*, preschool, daycare, childcare, uni, university, class, assembly, excursion'],
  ['coffee', 'coffee*, cafe, café, tea'],
  ['food', 'breakfast, brunch, lunch*, dinner*, bbq, barbecue, restaurant, cook*, bak*, takeaway, momo*, pizza, picnic'],
  ['gift', 'gift*, present, presents'],
  ['shopping', 'shop*, grocer*, buy, supermarket, market*'],
  ['hair', 'hair*, barber*, salon'],
  ['flight', 'flight*, fly, flying, airport'],
  ['trip', 'trip*, travel*, hotel, holiday*, camp*, pack, packing'],
  ['train', 'train, bus, tram'],
  ['car', 'car, mechanic, rego, driv*, petrol, parking'],
  ['laundry', 'laundry, washing, ironing'],
  ['garden', 'garden*, mow*, lawn*, plants, watering'],
  ['bins', 'bin, bins, rubbish, recycling'],
  ['cleaning', 'clean*, tidy*, vacuum*, dishes, mop*'],
  ['repair', 'plumb*, electrician, repair*, fix, fixing'],
  ['movie', 'movie*, cinema, film*'],
  ['call', 'call, phone, zoom'],
  ['meeting', 'meeting*, interview*, catch up, catch-up, catchup'],
  ['money', 'bill, bills, rent, pay, invoice*, bank, tax, budget'],
  ['sleep', 'bed, bedtime, nap*, sleep*'],
  ['morning', 'morning'],
] as const;

type WordIcon = (typeof WORDS)[number][0];

/** Accents too. Spelled out, because older phones don't know the shorter ways to write it. */
const LETTER = 'a-z\\u00c0-\\u024f0-9';

const RULES = WORDS.map(([icon, words]) => {
  const any = words.split(', ').map((word) => word.replace('*', `[${LETTER}]*`));
  return [icon, new RegExp(`(?:^|[^${LETTER}])(?:${any.join('|')})(?![${LETTER}])`, 'i')] as const;
});

/** What a plan gets when its name says nothing. */
const USUAL = {
  event: 'calendar',
  work: 'work',
  birthday: 'birthday',
  activity: 'activity',
  phone: 'phone',
  workout: 'workout',
  // Not the tick in a circle, which would look like a task that is done.
  task: 'todo',
  routine: 'routine',
  off: 'dayOff',
} as const satisfies Record<TimelineItem['kind'], string>;

export type PlanIcon = WordIcon | (typeof USUAL)[TimelineItem['kind']];

/** The icon that fits a plan, from its name: a ball for "Football training". */
export function planIcon({ kind, title }: Pick<TimelineItem, 'kind' | 'title'>): PlanIcon {
  if (kind === 'work' || kind === 'birthday' || kind === 'off') return USUAL[kind];
  // "Art: Swimming lesson" is about swimming, whatever the child is called.
  const words = kind === 'activity' || kind === 'routine' ? title.replace(/^[^:]*: /, '') : title;
  return RULES.find(([, fits]) => fits.test(words))?.[0] ?? USUAL[kind];
}

const GOES: PlanIcon[] = ['activity', 'bike', 'car', 'flight', 'steps', 'swim', 'train', 'trip'];
const HOPS: PlanIcon[] = ['basketball', 'dance', 'football', 'music', 'party', 'pet', 'tennis', 'workout'];

/** How a plan's icon moves while the plan is on: along, like a car; up and down, like a ball; or from side to side. */
export function planMotion(icon: PlanIcon): 'go' | 'hop' | 'sway' {
  return GOES.includes(icon) ? 'go' : HOPS.includes(icon) ? 'hop' : 'sway';
}
