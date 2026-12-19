import { ltrMath } from '../src/lib/bidi';
import { buildGameHtml, GameContent, storedGameHtml, WORLD_LOOK, WORLD_SKY } from '../src/lib/gameTemplate';

const content: GameContent = {
  title: 'לוח הכפל',
  emoji: '✖️',
  style: 'quiz',
  theme: 'space',
  learn: [{ title: 'כפל', text: 'כפל הוא חיבור חוזר.', example: '2 × 3 = 2 + 2 + 2' }],
  questions: [{ q: '2 × 3 = ?', options: ['5', '6'], answer: 1, explain: 'כי 2 + 2 + 2 = 6', hint: 'חברו 2 שלוש פעמים', topic: 'כפל ב-2' }],
};

/** The inline script of a built game. */
function scriptOf(html: string): string {
  return html.match(/<script>([\s\S]*)<\/script>/)![1];
}

describe('game template', () => {
  it('carries the chosen style and theme, the explanations and the hints into the game', () => {
    const html = buildGameHtml(content);
    for (const part of ['"style":"quiz"', '"theme":"space"', 'כי 2 + 2 + 2 = 6', 'חברו 2 שלוש פעמים', '2 × 3 = 2 + 2 + 2']) {
      expect(html).toContain(part);
    }
  });

  it('draws the game in its own world, and in the surprise world when it names none', () => {
    const world = (theme?: string) => buildGameHtml({ ...content, theme }).match(/var W="(\w+)"/)![1];
    expect(world('sea')).toBe('sea');
    expect(world(undefined)).toBe('surprise');
    expect(world('constructor')).toBe('surprise');
  });

  it("paints every game in its world's own colours", () => {
    expect(Object.keys(WORLD_LOOK).sort()).toEqual(Object.keys(WORLD_SKY).sort());
    const look = (theme?: string) => JSON.parse(buildGameHtml({ ...content, theme }).match(/LOOK=(\{.*?\});var D=/)![1]);
    expect(look('sea')).toEqual(WORLD_LOOK.sea);
    expect(look(undefined)).toEqual(WORLD_LOOK.surprise);
    expect(WORLD_SKY.football).toEqual([WORLD_LOOK.football.bg[2], WORLD_LOOK.football.bg[1]]);
  });

  it('carries only the drawings the game shows', () => {
    const art = (theme: string, style: string) => Object.keys(JSON.parse(buildGameHtml({ ...content, theme, style }).match(/var ART=(\{.*?\});var W=/)![1]));
    expect(art('sea', 'quiz').sort()).toEqual(['sea', 'wave', 'win', 'write']);
    expect(art('sea', 'adventure')).not.toContain('earth');
    expect(art('space', 'adventure')).toEqual(expect.arrayContaining(['cover', 'ground', 'earth', 'moon', 'mars', 'saturn', 'space']));
  });

  it('links back to the site at the end of every game', () => {
    expect(scriptOf(buildGameHtml(content))).toContain("made.href='https://hatzilu.app'");
  });

  it('produces a script that parses, and content that cannot break out of it', () => {
    const html = buildGameHtml({ ...content, title: '</script><b>' });
    expect(() => new Function(scriptOf(html))).not.toThrow();
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });

  it('renders a game the server stored as content, and leaves older full-HTML games as they are', () => {
    expect(storedGameHtml(JSON.stringify(content))).toBe(buildGameHtml(content));
    expect(storedGameHtml('<!DOCTYPE html><html></html>')).toBe('<!DOCTYPE html><html></html>');
    expect(storedGameHtml(undefined)).toBeUndefined();
    expect(storedGameHtml('{"title":"x"}')).toBeUndefined();
    expect(storedGameHtml('{broken')).toBeUndefined();
  });
  it('keeps math left-to-right inside the game, like the app does', () => {
    const html = buildGameHtml({ title: 't', emoji: '⭐', learn: [], questions: [{ q: 'q', options: ['a', 'b'], answer: 0 }] });
    const src = html.match(/function ltrMath\(t\)\{[^\n]*\}/)![0];
    const gameLtr = new Function(`${src}; return ltrMath;`)();
    for (const t of ['3,000 + ?,000 = 7,000', '7,000', '13 − 5 = ?', 'כמה מאות יש ב-1,000?', 'היו 3 תפוחים', 'השלימו: 2,450, 2,500, ___', 'קודם משלימים ל-10: 8 + 2 = 10', 'עוד 3: 5, 6, 7', '8 : 2 = 4', 'זוגות: 1+9, 2+8, 3+7, 4+6, 5+5', '-3', 'קטן יותר מ--1.', 'ב-5 ימים']) {
      expect(gameLtr(t)).toBe(ltrMath(t));
    }
  });
});
