import { findOnList, groupForShopping, guessAisle, parseQuickAdd, parseQuickAddList, planQuickAdds, usualsToOffer, type ShoppingItem } from '../shopping';

function item(name: string, extra: Partial<ShoppingItem> = {}): ShoppingItem {
  return { id: name, listId: 'l', name, quantity: null, aisle: null, addedBy: null, checkedAt: null, checkedBy: null, createdAt: '', ...extra };
}

describe('shopping list', () => {
  it('guesses aisles from common names', () => {
    expect(guessAisle('Full cream milk')).toBe('Dairy and eggs');
    expect(guessAisle('Bananas')).toBe('Fruit and veg');
    expect(guessAisle('Dog food')).toBe('Pet');
    expect(guessAisle('Birthday candles')).toBe('Other');
  });

  it.each([
    ['Toilet rolls', 'Household'],
    ['Cling wrap', 'Household'],
    ['Ice cream', 'Frozen'],
    ['Peanut butter', 'Pantry'],
    ['Coconut milk', 'Pantry'],
    ['Tinned tuna', 'Pantry'],
    ['Orange juice', 'Drinks'],
    ['Baby wipes', 'Baby'],
    ['Baby spinach', 'Fruit and veg'],
    ['Cat litter', 'Pet'],
    ['Bread rolls', 'Bakery'],
    ['Wraps', 'Bakery'],
    ['Butter', 'Dairy and eggs'],
    ['Chicken', 'Meat and fish'],
    ['Rice', 'Pantry'],
  ])('puts %s in %s', (name, aisle) => {
    expect(guessAisle(name)).toBe(aisle);
  });

  it('reads quantities from quick add', () => {
    expect(parseQuickAdd('2 milk')).toEqual({ name: 'milk', quantity: '2' });
    expect(parseQuickAdd('500g mince')).toEqual({ name: 'mince', quantity: '500g' });
    expect(parseQuickAdd('2 x milk')).toEqual({ name: 'milk', quantity: '2' });
    expect(parseQuickAdd('2x 500g mince')).toEqual({ name: '500g mince', quantity: '2' });
    expect(parseQuickAdd('eggs x2')).toEqual({ name: 'eggs', quantity: '2' });
    expect(parseQuickAdd('  bread  ')).toEqual({ name: 'bread', quantity: null });
    expect(parseQuickAdd('   ')).toBeNull();
  });

  it('reads several items at once', () => {
    expect(parseQuickAddList('milk, 6 bananas\nbread; ,')).toEqual([
      { name: 'milk', quantity: null },
      { name: 'bananas', quantity: '6' },
      { name: 'bread', quantity: null },
    ]);
    // A comma inside a number isn't between items.
    expect(parseQuickAddList('1,5kg rice')).toEqual([{ name: 'rice', quantity: '1.5kg' }]);
    expect(parseQuickAddList(' , ')).toEqual([]);
    expect(parseQuickAddList('a'.repeat(200))[0].name).toHaveLength(120);
  });

  it('raises the number of what is already on the list, also when typed twice', () => {
    const milk = item('Milk', { quantity: '1' });
    const plan = planQuickAdds([milk], parseQuickAddList('milk, eggs, 2 milk'));
    expect(plan.add).toEqual([{ name: 'eggs', quantity: null }]);
    expect(plan.raise.map((r) => [r.item.id, r.total])).toEqual([['Milk', '4']]);
  });

  it('groups by aisle in store order, with ticked items last', () => {
    const { toBuy, done } = groupForShopping([
      item('Milk'),
      item('Bananas'),
      item('Candles'),
      item('Apples'),
      item('Bread', { checkedAt: '2026-12-23T01:00:00Z' }),
      item('Tape', { aisle: 'Household' }),
    ]);
    expect(toBuy.map((g) => [g.aisle, g.items.map((i) => i.name)])).toEqual([
      ['Fruit and veg', ['Apples', 'Bananas']],
      ['Dairy and eggs', ['Milk']],
      ['Household', ['Tape']],
      ['Other', ['Candles']],
    ]);
    expect(done.map((i) => i.name)).toEqual(['Bread']);
  });

  it('finds an item that is already on the list and adds up the number', () => {
    const items = [item('Milk', { quantity: '2' }), item('Bread'), item('Nappies', { quantity: '1 pack' }), item('Eggs', { checkedAt: 'x' })];
    expect(findOnList(items, { name: ' milk', quantity: '2' })).toMatchObject({ item: { name: 'Milk' }, total: '4' });
    expect(findOnList(items, { name: 'bread', quantity: null })?.total).toBe('2');
    // Ticked off, not on the list, or not a plain number: add it as usual.
    expect(findOnList(items, { name: 'Eggs', quantity: null })).toBeNull();
    expect(findOnList(items, { name: 'Tea', quantity: null })).toBeNull();
    expect(findOnList(items, { name: 'Nappies', quantity: null })).toBeNull();
  });
});

describe('things often bought', () => {
  const usual = (name: string, times: number, lastAt = '2026-12-01') => ({ name, times, lastAt });

  it('offers what was bought twice or more and isn’t on the list, most often first', () => {
    const usuals = [usual('Milk', 9), usual('Bread', 4), usual('Eggs', 5), usual('Candles', 1), usual('Tea', 4, '2026-12-20')];
    expect(usualsToOffer(usuals, [item(' milk ')]).map((u) => u.name)).toEqual(['Eggs', 'Tea', 'Bread']);
  });

  it('offers at most eight', () => {
    expect(usualsToOffer(Array.from({ length: 20 }, (_, i) => usual(`Item ${i}`, 3)), [])).toHaveLength(8);
  });
});
