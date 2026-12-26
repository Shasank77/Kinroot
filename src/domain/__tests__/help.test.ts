import { HELP_TOPICS, searchHelp } from '../help';
import { WHATS_NEW } from '../whatsNew';

describe('help search', () => {
  it('finds answers with every word, and those with them in the question first', () => {
    const found = searchHelp('Maps');
    expect(found[0].question).toBe('Can I open a place in maps?');
    expect(searchHelp('undo shopping').map((q) => q.question)).toContain('I deleted something by mistake');
    expect(searchHelp('zebra')).toEqual([]);
  });

  it('asks every question once', () => {
    const questions = HELP_TOPICS.flatMap((t) => t.questions.map((q) => q.question));
    expect(new Set(questions).size).toBe(questions.length);
  });

  it('keeps What’s new short', () => {
    expect(WHATS_NEW.lines.length).toBeLessThanOrEqual(5);
  });
});
