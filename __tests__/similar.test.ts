import { findSimilar, topicWords } from '../src/lib/similar';
import { Test } from '../src/lib/types';

const game = (id: string, title: string): Test => ({ id, ownerId: 'x', title, subject: 'math', isPublic: true, shareCode: '', createdAt: '' });

const LIBRARY = [
  game('1', 'חיבור וחיסור עד 20'),
  game('2', 'שם עצם, פועל ושם תואר'),
  game('3', 'חיות וצבעים באנגלית'),
  game('4', 'לוח הכפל'),
];

describe('findSimilar', () => {
  it('finds a library game whose title the request covers, despite Hebrew prefixes', () => {
    expect(findSimilar('חיבור וחיסור עד 20, כיתה ב׳', LIBRARY).map((g) => g.id)).toEqual(['1']);
    expect(findSimilar('הבן שלי צריך לתרגל את לוח הכפל', LIBRARY).map((g) => g.id)).toEqual(['4']);
    expect(findSimilar('מבחן באנגלית על חיות וצבעים', LIBRARY).map((g) => g.id)).toEqual(['3']);
  });

  it('does not suggest a game that only shares a word or two of a longer title', () => {
    expect(findSimilar('חיבור עשרוניים', LIBRARY)).toEqual([]);
    expect(findSimilar('שם המשפחה של הכלב', LIBRARY)).toEqual([]);
  });

  it('finds nothing for an empty or meaningless request', () => {
    expect(findSimilar('', LIBRARY)).toEqual([]);
    expect(findSimilar('מבחן בבקשה', LIBRARY)).toEqual([]);
  });

  it('keeps one game per title, at most three', () => {
    const many = [game('a', 'לוח הכפל'), game('b', 'לוח הכפל'), game('c', 'לוח הכפל עד 100'), game('d', 'הכפל והלוח'), game('e', 'כפל ולוח')];
    const found = findSimilar('לוח הכפל', many);
    expect(found.length).toBeLessThanOrEqual(3);
    expect(new Set(found.map((g) => g.title)).size).toBe(found.length);
  });

  it('reads Hebrew words without niqqud, punctuation and stop words', () => {
    expect(topicWords('חִיבּוּר, עד 20!')).toEqual(['חיבור', '20']);
  });
});
