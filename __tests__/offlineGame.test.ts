import { getBuiltinTest } from '../src/lib/builtinGames';
import { offlineFileName, offlineHtml } from '../src/lib/offlineGame';

describe('offline game file', () => {
  it('names the file after the game title, without characters file systems reject', () => {
    expect(offlineFileName('חשבון: כפל/חילוק?')).toBe('חשבון כפל חילוק.html');
    expect(offlineFileName('  ')).toBe('משחקון.html');
  });

  it('is a standalone HTML document with read-aloud and no external resources', () => {
    const html = offlineHtml(getBuiltinTest('builtin-english')!);
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('window.speak=');
    expect(html).not.toMatch(/(src|href)="https?:/);
  });

  it('carries the Rubik font in every weight the games use', () => {
    const html = offlineHtml(getBuiltinTest('builtin-math')!);
    const weights = [...html.matchAll(/@font-face\{font-family:'Rubik';font-weight:(\d+);src:url\(data:font\/woff2;base64,/g)].map((m) => m[1]);
    expect(weights).toEqual(['400', '700', '800', '900']);
  });

  it('refuses a game that has no HTML loaded', () => {
    const { html: _html, ...meta } = getBuiltinTest('builtin-math')!;
    expect(() => offlineHtml(meta)).toThrow();
  });
});
