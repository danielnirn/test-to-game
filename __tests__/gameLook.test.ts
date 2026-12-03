import { gameLook } from '../src/lib/types';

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
