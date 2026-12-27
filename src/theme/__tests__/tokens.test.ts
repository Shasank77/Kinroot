import { colours, contrast, markOn, memberColours, softFill, textOn } from '../tokens';

describe.each(['light', 'dark'] as const)('%s colours are readable', (scheme) => {
  const c = colours[scheme];
  test.each([
    ['text on a card', c.text, c.surface],
    ['muted text on a card', c.textMuted, c.surface],
    ['muted text on the page', c.textMuted, c.background],
    ['an example in a field', c.placeholder, c.surface],
    ['brand text on a card', c.primary, c.surface],
    ['a chosen option', c.primary, c.primarySoft],
    ['a main button', c.primaryText, c.primaryFill],
    ['a delete button on the page', c.danger, c.background],
    ['an error', c.danger, c.surface],
    ['a success note', c.success, c.surface],
  ])('%s', (_, front, back) => {
    expect(contrast(front, back)).toBeGreaterThanOrEqual(4.5);
  });

  test.each(Object.entries(c.tiles))('the %s tile', (_, tile) => {
    expect(contrast(tile.text, tile.fill)).toBeGreaterThanOrEqual(7);
    expect(contrast(tile.muted, tile.fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tile.mark, tile.fill)).toBeGreaterThanOrEqual(3);
  });

  test.each([...memberColours, '#64748B', '#0F766E'])('a plan in %s', (colour) => {
    const fill = softFill(colour, scheme);
    for (const text of [c.text, c.softMuted, c.softPrimary, c.softSuccess]) expect(contrast(text, fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(markOn(colour, fill), fill)).toBeGreaterThanOrEqual(3);
  });

  test('something that is not a colour gives a plain card', () => {
    expect(softFill('teal', scheme)).toBe(c.surface);
  });

  test('the edge of a field or tick box', () => {
    for (const back of [c.surface, c.background]) expect(contrast(c.outline, back)).toBeGreaterThanOrEqual(3);
  });
});

test('initials are readable on every colour people can pick', () => {
  for (const colour of memberColours) expect(contrast(textOn(colour), colour)).toBeGreaterThanOrEqual(4.5);
});
