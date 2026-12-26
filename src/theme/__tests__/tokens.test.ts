import { colours, contrast, memberColours, textOn } from '../tokens';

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

  test('the edge of a field or tick box', () => {
    for (const back of [c.surface, c.background]) expect(contrast(c.outline, back)).toBeGreaterThanOrEqual(3);
  });
});

test('initials are readable on every colour people can pick', () => {
  for (const colour of memberColours) expect(contrast(textOn(colour), colour)).toBeGreaterThanOrEqual(4.5);
});
