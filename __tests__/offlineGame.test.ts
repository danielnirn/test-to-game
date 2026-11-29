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

  it('refuses a game that has no HTML loaded', () => {
    const { html: _html, ...meta } = getBuiltinTest('builtin-math')!;
    expect(() => offlineHtml(meta)).toThrow();
  });
});
