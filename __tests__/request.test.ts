import { firstRequest } from '../src/lib/request';

describe('the first message of a new game', () => {
  it('adds the grade and the vowelized wish to what the parent wrote', () => {
    expect(firstRequest('שברים', 'ג', true)).toBe('שברים · כיתה ג׳ · משחק מנוקד');
  });

  it('keeps the text as it is when nothing was picked', () => {
    expect(firstRequest('  שברים ', null, false)).toBe('שברים');
  });

  it('works with a photo and no text', () => {
    expect(firstRequest('', null, true)).toBe('משחק מנוקד');
    expect(firstRequest('', 'א', false)).toBe('כיתה א׳');
  });
});
