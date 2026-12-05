jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import { getScores, isBetter, parseScore, saveScore, withReported } from '../src/lib/scores';

describe('game scores', () => {
  it('accepts a sensible score and clamps it to the number of questions', () => {
    expect(parseScore(5, 6)).toEqual({ score: 5, total: 6 });
    expect(parseScore(9, 6)).toEqual({ score: 6, total: 6 });
    expect(parseScore(-2, 6)).toEqual({ score: 0, total: 6 });
  });

  it('rejects values a game should never report', () => {
    expect(parseScore('5', 6)).toBeNull();
    expect(parseScore(5, 0)).toBeNull();
    expect(parseScore(NaN, 6)).toBeNull();
    expect(parseScore(5, 100000)).toBeNull();
  });

  it('keeps only the best result', () => {
    expect(isBetter({ score: 4, total: 6 }, undefined)).toBe(true);
    expect(isBetter({ score: 5, total: 6 }, { score: 4, total: 6 })).toBe(true);
    expect(isBetter({ score: 3, total: 6 }, { score: 4, total: 6 })).toBe(false);
  });

  it('saves a score per game and does not replace it with a worse one', async () => {
    await saveScore('a', { score: 5, total: 6 });
    await saveScore('a', { score: 2, total: 6 });
    await saveScore('b', { score: 1, total: 4 });
    expect(await getScores()).toEqual({ a: { score: 5, total: 6 }, b: { score: 1, total: 4 } });
  });
});

describe('withReported', () => {
  it('shows a game a child played from a link as played, with the best score', () => {
    const reported = [
      { testId: 'a', score: 6, total: 10 },
      { testId: 'a', score: 10, total: 10 },
      { testId: 'b', score: 3, total: 0 },
    ];
    expect(withReported({ c: { score: 1, total: 2 } }, reported)).toEqual({
      a: { score: 10, total: 10 },
      c: { score: 1, total: 2 },
    });
  });

  it('keeps a better score played on this device', () => {
    expect(withReported({ a: { score: 9, total: 10 } }, [{ testId: 'a', score: 5, total: 10 }])).toEqual({ a: { score: 9, total: 10 } });
  });
});
