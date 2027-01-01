/** The shared shopping list. */

export interface ShoppingItem {
  id: string;
  listId: string;
  name: string;
  quantity: string | null;
  aisle: string | null;
  addedBy: string | null;
  checkedAt: string | null;
  checkedBy: string | null;
  createdAt: string;
}

export interface ShoppingList {
  id: string;
  name: string;
  store: string | null;
  /** Null until the household changes the ones the app starts with. */
  quickPicks: string[] | null;
}

/** Something the household has ticked off before. */
export interface UsualItem {
  name: string;
  /** How many times it was bought. */
  times: number;
  lastAt: string;
}

/** How many to offer, so they fit in a couple of rows. */
const MAX_USUALS = 8;

/** Everyday items to add with one tap, until the household changes them. */
export const DEFAULT_QUICK_PICKS = ['Milk', 'Eggs', 'Bread', 'Butter', 'Cheese', 'Bananas', 'Apples', 'Tomatoes', 'Potatoes', 'Onions', 'Chicken', 'Rice'];

/** As the database checks. */
export const MAX_QUICK_PICKS = 15;
export const MAX_QUICK_PICK_LENGTH = 40;

const keyOf = (name: string) => name.trim().toLowerCase();

/** What a pick puts on the list: "2 milk" is two of milk. */
export function pickedItem(pick: string): { name: string; quantity: string | null } {
  return parseQuickAdd(pick) ?? { name: pick, quantity: null };
}

/** The items still to buy that a pick stands for. */
export function onListFor(items: ShoppingItem[], pick: string): ShoppingItem[] {
  const key = keyOf(pickedItem(pick).name);
  return items.filter((i) => !i.checkedAt && keyOf(i.name) === key);
}

/** Puts a new pick at the end. */
export function addQuickPick(picks: string[], text: string): { picks: string[] } | { problem: string } {
  const pick = text.trim().replace(/\s+/g, ' ').slice(0, MAX_QUICK_PICK_LENGTH);
  if (!pick) return { problem: 'Type an item first.' };
  const same = picks.find((p) => samePick(p, pick));
  if (same) return { problem: `${same} is already a quick pick.` };
  if (picks.length >= MAX_QUICK_PICKS) return { problem: `You can have up to ${MAX_QUICK_PICKS} quick picks.` };
  return { picks: [...picks, pick] };
}

const samePick = (a: string, b: string) => keyOf(pickedItem(a).name) === keyOf(pickedItem(b).name);

/** More everyday items, to make a quick pick without typing. */
const MORE_PICKS = ['Yoghurt', 'Pasta', 'Cereal', 'Coffee', 'Tea', 'Carrots', 'Mince', 'Juice', 'Sugar', 'Oil', 'Toilet paper', 'Dishwashing liquid'];

/** Few enough to take in at a glance. */
const MAX_SUGGESTED = 10;

/** What could become a quick pick: what the household buys most, then everyday items, also ones they removed. */
export function picksToSuggest(picks: string[], usuals: UsualItem[]): string[] {
  const bought = usualsToOffer(usuals, []).map((u) => u.name).filter((name) => name.length <= MAX_QUICK_PICK_LENGTH);
  const suggested: string[] = [];
  for (const name of [...bought, ...DEFAULT_QUICK_PICKS, ...MORE_PICKS]) {
    if (![...picks, ...suggested].some((p) => samePick(p, name))) suggested.push(name);
  }
  return suggested.slice(0, MAX_SUGGESTED);
}

/** What to offer adding again: bought at least twice, not on the list or a quick pick, most often first. */
export function usualsToOffer(usuals: UsualItem[], items: ShoppingItem[], picks: string[] = []): UsualItem[] {
  const listed = new Set([...items.map((i) => keyOf(i.name)), ...picks.map((p) => keyOf(pickedItem(p).name))]);
  return usuals
    .filter((u) => u.times >= 2 && !listed.has(keyOf(u.name)))
    .sort((a, b) => b.times - a.times || b.lastAt.localeCompare(a.lastAt) || a.name.localeCompare(b.name))
    .slice(0, MAX_USUALS);
}

export const AISLES = [
  'Fruit and veg',
  'Bakery',
  'Dairy and eggs',
  'Meat and fish',
  'Pantry',
  'Frozen',
  'Drinks',
  'Household',
  'Personal care',
  'Baby',
  'Pet',
  'Other',
] as const;

/** First match wins, so names that hold another aisle's word ("toilet rolls", "peanut butter") come first. */
const KEYWORDS: [string, RegExp][] = [
  ['Frozen', /\b(frozen|ice ?creams?|ice blocks?|icy poles?|fish fingers?|peas)\b/i],
  ['Household', /\b(toilet (paper|rolls?|cleaner)|loo rolls?|paper towels?|kitchen rolls?|tissues?|detergent|laundry|dishwash\w*|washing (up|powder|liquid)|(bin|garbage) (bags?|liners?)|foil|cling ?(wrap|film)|glad ?wrap|baking paper|sponges?|bleach|batter(y|ies)|light ?(bulbs?|globes?))\b/i],
  ['Pet', /\b(dogs?|cats?|puppy|kitten|pets?|kibble|litter)\b/i],
  ['Baby', /\b(nappies|nappy|wipes|formula|baby (food|wash|powder|lotion|shampoo))\b/i],
  ['Personal care', /\b(shampoo|conditioner|soap|toothpaste|toothbrush\w*|deodorant|razors?|sunscreen|(hand|face|shaving) cream|moisturi[sz]er)\b/i],
  ['Pantry', /\b((peanut|almond|cashew|nut) butter|(coconut|condensed|evaporated) (milk|cream)|cream crackers?|(tomato|bbq|fish|oyster) (sauce|paste)|ketchup|stock|(tinned|canned)|(tins?|cans?) of|(rice|corn) cakes?|(potato|corn) chips|(garlic|onion) powder|cream of \w+|vinegar)\b/i],
  ['Drinks', /\b(juice|cordial|soft drinks?|(iced )?coffee|tea|cola|lemonade|(sparkling|mineral|spring) water|water|beer|wine)\b/i],
  ['Fruit and veg', /\b(apples?|bananas?|oranges?|lemons?|limes?|grapes|berries|strawberr\w*|blueberr\w*|tomato\w*|potato\w*|onions?|garlic|carrots?|lettuce|spinach|broccoli|avocados?|cucumbers?|capsicums?|mushrooms?|fruit|veg\w*)\b/i],
  ['Meat and fish', /\b(chicken|beef|mince|lamb|pork|sausages?|bacon|ham|fish|salmon|tuna|prawns?)\b/i],
  ['Dairy and eggs', /\b(milk|cheese|butter|yoghurt|yogurt|eggs?|cream)\b/i],
  ['Bakery', /\b(bread|rolls?|wraps?|bagels?|muffins?|croissants?|buns?)\b/i],
  ['Pantry', /\b(rice|pasta|flour|sugar|oil|cereal|oats|beans|sauce|spices?|salt|pepper|honey|jam|biscuits?|crackers?|chips|noodles|tins?|cans?)\b/i],
];

/** A best guess at the aisle from the item's name, for sorting. */
export function guessAisle(name: string): string {
  for (const [aisle, pattern] of KEYWORDS) if (pattern.test(name)) return aisle;
  return 'Other';
}

/** "2 milk", "2 x milk" or "milk x2" becomes quantity 2 and name milk. */
export function parseQuickAdd(text: string): { name: string; quantity: string | null } | null {
  const trimmed = text.trim().replace(/\s+/g, ' ');
  if (!trimmed) return null;
  const times = /^(\d+)\s?[x×]\s(.+)$/i.exec(trimmed);
  if (times) return { name: times[2], quantity: times[1] };
  const leading = /^(\d+(?:\.\d+)?\s?(?:kg|g|l|ml|pk|packs?)?)\s+(.+)$/i.exec(trimmed);
  if (leading) return { name: leading[2], quantity: leading[1] };
  const trailing = /^(.+?)\s*[x×]\s?(\d+)$/i.exec(trimmed);
  if (trailing) return { name: trailing[1], quantity: trailing[2] };
  return { name: trimmed, quantity: null };
}

/** "milk, 2 eggs, bread" is three things. A comma inside a number, as in "1,5 kg", stays. */
export function parseQuickAddList(text: string): { name: string; quantity: string | null }[] {
  return text
    .replace(/(\d),(\d)/g, '$1.$2')
    .split(/[,;\n]/)
    .flatMap((part) => parseQuickAdd(part) ?? [])
    // The longest name that can be saved.
    .map((item) => ({ ...item, name: item.name.slice(0, 120) }));
}

/**
 * What to do with several things at once: the ones to add, and the ones
 * already on the list, whose number goes up instead.
 */
export function planQuickAdds(
  items: ShoppingItem[],
  added: { name: string; quantity: string | null }[],
): { add: { name: string; quantity: string | null }[]; raise: { item: ShoppingItem; total: string }[] } {
  const add: { name: string; quantity: string | null }[] = [];
  const raise = new Map<string, { item: ShoppingItem; total: string }>();
  for (const one of added) {
    // The number may have gone up already, when something was typed twice.
    const match = findOnList(items.map((i) => ({ ...i, quantity: raise.get(i.id)?.total ?? i.quantity })), one);
    if (match) raise.set(match.item.id, match);
    else add.push(one);
  }
  return { add, raise: [...raise.values()] };
}

/**
 * The item still to buy with the same name, and the number it would have with this one added.
 * Null when there is none, or when a quantity such as "1 pack" can't be added up.
 */
export function findOnList(items: ShoppingItem[], added: { name: string; quantity: string | null }): { item: ShoppingItem; total: string } | null {
  const name = added.name.trim().toLowerCase();
  const item = items.find((i) => !i.checkedAt && i.name.trim().toLowerCase() === name);
  if (!item) return null;
  const total = count(item.quantity) + count(added.quantity);
  return Number.isNaN(total) ? null : { item, total: String(total) };
}

/** The most the plus button goes to. */
export const MAX_COUNT = 99;

/** How many to buy, for the minus and plus buttons. Null for a quantity such as "500g", which they can't change. */
export function countOf(item: ShoppingItem): number | null {
  const number = count(item.quantity);
  return Number.isNaN(number) ? null : number;
}

/** No quantity means one. */
function count(quantity: string | null): number {
  if (!quantity) return 1;
  return /^\d+$/.test(quantity) ? Number(quantity) : NaN;
}

export interface AisleGroup {
  aisle: string;
  items: ShoppingItem[];
}

/** Items still to buy, grouped in store order, then everything ticked off. */
export function groupForShopping(items: ShoppingItem[]): { toBuy: AisleGroup[]; done: ShoppingItem[] } {
  const toBuy = items.filter((i) => !i.checkedAt);
  const groups = new Map<string, ShoppingItem[]>();
  for (const item of toBuy) {
    const aisle = item.aisle ?? guessAisle(item.name);
    groups.set(aisle, [...(groups.get(aisle) ?? []), item]);
  }
  const order = (aisle: string) => {
    const index = (AISLES as readonly string[]).indexOf(aisle);
    return index < 0 ? AISLES.length : index;
  };
  return {
    toBuy: [...groups.entries()]
      .sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b))
      .map(([aisle, list]) => ({ aisle, items: list.sort((x, y) => x.name.localeCompare(y.name)) })),
    done: items
      .filter((i) => i.checkedAt)
      .sort((a, b) => (b.checkedAt ?? '').localeCompare(a.checkedAt ?? '')),
  };
}
