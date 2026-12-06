import { gameInfo } from '../src/lib/gameInfo';
import { buildGameHtml, GameContent } from '../src/lib/gameTemplate';

const content: GameContent = {
  title: 'כפל; עד 10',
  emoji: '✖️',
  learn: [],
  questions: [
    { q: '3 × 4 = ?', options: ['12', '7'], answer: 0, topic: 'כפל ב-3' },
    { q: 'שאלה; עם נקודה ופסיק', options: ['א', 'ב'], answer: 1, topic: 'כפל ב-3' },
    { q: '5 × 2 = ?', options: ['10', '7'], answer: 0, topic: 'כפל ב-5' },
  ],
};

describe('gameInfo', () => {
  it('reads the questions, topics and a sample back from a game', () => {
    expect(gameInfo(buildGameHtml(content))).toEqual({
      questions: 3,
      topics: ['כפל ב-3', 'כפל ב-5'],
      sample: { q: '3 × 4 = ?', options: ['12', '7'], answer: 0 },
    });
  });

  it('knows nothing about games made before the templates', () => {
    expect(gameInfo('<html><body>old game</body></html>')).toBeNull();
    expect(gameInfo(undefined)).toBeNull();
  });
});
