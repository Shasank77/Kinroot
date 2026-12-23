import { activityDraftToInput, activityToDraft, newActivityDraft, validateActivityDraft } from '../activityInput';

describe('activity form', () => {
  const draft = { ...newActivityDraft(new Date(2026, 11, 23), 'mia'), title: 'Swimming', helperMemberId: 'sam' };

  it('needs a person, a title and valid times', () => {
    expect(validateActivityDraft(draft)).toEqual({});
    expect(Object.keys(validateActivityDraft({ ...draft, memberId: '', title: '' })).sort()).toEqual(['memberId', 'title']);
    expect(validateActivityDraft({ ...draft, endTime: '15:00' }).endTime).toMatch(/after/);
  });

  it('repeats weekly on the chosen day and keeps the helper', () => {
    const input = activityDraftToInput(draft);
    expect(input.repeatRule).toBe('FREQ=WEEKLY;BYDAY=WE');
    expect(input.helperMemberId).toBe('sam');
    expect(activityToDraft({ ...input, id: 'a1', householdId: 'h1' })).toMatchObject({
      date: '2026-12-23',
      startTime: '15:30',
      endTime: '16:30',
      repeat: 'weekly',
    });
  });
});
