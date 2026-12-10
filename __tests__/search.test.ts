import { normalize, searchTests } from '../src/lib/search';
import { Test } from '../src/lib/types';

const game = (id: string, title: string, subject: Test['subject'], grade: string | null): Test => ({
  id,
  ownerId: 'o',
  title,
  subject,
  grade,
  style: null,
  theme: null,
  html: '',
  isPublic: true,
  shareCode: 'ABC123',
  createdAt: '2026-12-01T00:00:00Z',
});

const games = [game('1', 'שברים פשוטים', 'math', 'ד'), game('2', 'אותיות סופיות', 'language', 'א'), game('3', 'Colors and Numbers', 'english', 'ג׳')];

describe('game search', () => {
  it('keeps every game for an empty query', () => {
    expect(searchTests(games, '   ')).toHaveLength(3);
  });

  it('finds by title, subject or grade', () => {
    expect(searchTests(games, 'שברים').map((t) => t.id)).toEqual(['1']);
    expect(searchTests(games, 'חשבון').map((t) => t.id)).toEqual(['1']);
    expect(searchTests(games, 'כיתה א').map((t) => t.id)).toEqual(['2']);
  });

  it('needs every word, in any order', () => {
    expect(searchTests(games, 'פשוטים ד').map((t) => t.id)).toEqual(['1']);
    expect(searchTests(games, 'שברים אנגלית')).toEqual([]);
  });

  it('ignores case, niqqud and quote marks', () => {
    expect(searchTests(games, 'colors').map((t) => t.id)).toEqual(['3']);
    expect(searchTests(games, 'כיתה ג').map((t) => t.id)).toEqual(['3']);
    expect(normalize('שָׁלוֹם')).toBe('שלום');
  });
});
