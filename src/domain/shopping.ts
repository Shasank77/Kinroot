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

const KEYWORDS: [string, RegExp][] = [
  ['Fruit and veg', /\b(apples?|bananas?|oranges?|lemons?|grapes|berries|strawberr\w*|tomato\w*|potato\w*|onions?|garlic|carrots?|lettuce|spinach|broccoli|avocados?|cucumbers?|capsicums?|mushrooms?|fruit|veg\w*)\b/i],
  ['Bakery', /\b(bread|rolls?|wraps?|bagels?|muffins?|croissants?|buns?)\b/i],
  ['Dairy and eggs', /\b(milk|cheese|butter|yoghurt|yogurt|eggs?|cream)\b/i],
  ['Meat and fish', /\b(chicken|beef|mince|lamb|pork|sausages?|bacon|ham|fish|salmon|tuna|prawns?)\b/i],
  ['Frozen', /\b(frozen|ice ?cream|peas)\b/i],
  ['Drinks', /\b(juice|water|soft drinks?|coffee|tea|cola)\b/i],
  ['Baby', /\b(nappies|nappy|wipes|formula|baby)\b/i],
  ['Pet', /\b(dog|cat|pet|kibble|litter)\b/i],
  ['Household', /\b(toilet paper|paper towels?|detergent|dishwash\w*|bin bags?|foil|cling ?wrap|sponges?|bleach)\b/i],
  ['Personal care', /\b(shampoo|conditioner|soap|toothpaste|toothbrush\w*|deodorant|razors?|sunscreen)\b/i],
  ['Pantry', /\b(rice|pasta|flour|sugar|oil|cereal|oats|beans|sauce|spices?|salt|pepper|honey|jam|biscuits?|chips|noodles|tins?|cans?)\b/i],
];

/** A best guess at the aisle from the item's name, for sorting. */
export function guessAisle(name: string): string {
  for (const [aisle, pattern] of KEYWORDS) if (pattern.test(name)) return aisle;
  return 'Other';
}

/** "2 milk" or "milk x2" becomes quantity 2 and name milk. */
export function parseQuickAdd(text: string): { name: string; quantity: string | null } | null {
  const trimmed = text.trim().replace(/\s+/g, ' ');
  if (!trimmed) return null;
  const leading = /^(\d+(?:\.\d+)?\s?(?:kg|g|l|ml|pk|packs?)?)\s+(.+)$/i.exec(trimmed);
  if (leading) return { name: leading[2], quantity: leading[1] };
  const trailing = /^(.+?)\s*[x×]\s?(\d+)$/i.exec(trimmed);
  if (trailing) return { name: trailing[1], quantity: trailing[2] };
  return { name: trimmed, quantity: null };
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
