import { gameSky } from '../src/components/worlds';
import { buildGameHtml, WORLD_SKY } from '../src/lib/gameTemplate';

const html = (theme?: string) => buildGameHtml({ title: 't', emoji: '⭐', theme, learn: [], questions: [{ q: 'q', options: ['a', 'b'], answer: 0 }] });

describe('gameSky', () => {
  it('continues the sky of the game below the bar', () => {
    expect(gameSky({ theme: 'sea', html: html('sea') })).toEqual({ bg: WORLD_SKY.sea[0], ink: '#FFFFFF', dark: true });
    expect(gameSky({ theme: null, html: html() }).bg).toBe(WORLD_SKY.surprise[0]);
  });

  it('stays on paper for an old game with a page of its own, and while loading', () => {
    expect(gameSky({ theme: null, html: '<!DOCTYPE html><html></html>' }).dark).toBe(false);
    expect(gameSky(null).dark).toBe(false);
  });
});
