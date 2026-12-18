import { gameLook, gameMeta } from '../src/lib/types';

describe('gameLook', () => {
  it('names the world and the game type', () => {
    expect(gameLook({ style: 'adventure', theme: 'sea' })).toBe('🐠 מתחת לים · מסע במפה');
    expect(gameLook({ style: 'quiz', theme: 'space' })).toBe('🚀 חלל · שאלון אמריקאי');
  });

  it('leaves out what is unknown or says nothing', () => {
    expect(gameLook({ style: 'adventure', theme: 'surprise' })).toBe('מסע במפה');
    expect(gameLook({ style: null, theme: null })).toBe('');
    expect(gameLook({})).toBe('');
  });
});

describe('gameMeta', () => {
  it('names the subject and the grade, or the range of grades', () => {
    expect(gameMeta({ subject: 'math', grade: 'ב' })).toBe('חשבון · כיתה ב׳');
    expect(gameMeta({ subject: 'math', grade: 'א-ב' })).toBe('חשבון · כיתות א׳–ב׳');
  });

  it('keeps any other grade as written, and leaves out a missing one', () => {
    expect(gameMeta({ subject: 'english', grade: 'ג׳' })).toBe('אנגלית · כיתה ג׳');
    expect(gameMeta({ subject: 'other', grade: null })).toBe('אחר');
  });
});
