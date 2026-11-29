import { BUILTIN_TESTS, getBuiltinTest } from '../src/lib/builtinGames';

describe('built-in library', () => {
  it('has a starter game for each basic subject', () => {
    expect(BUILTIN_TESTS.map((t) => t.subject).sort()).toEqual(['english', 'language', 'math', 'reading']);
  });

  it('builds a self-contained HTML game for every built-in', () => {
    for (const meta of BUILTIN_TESTS) {
      const html = getBuiltinTest(meta.id)?.html ?? '';
      expect(html).toContain('dir="rtl"');
      expect(html).not.toMatch(/(src|href)="https?:/);
    }
  });

  it('returns null for an unknown id', () => {
    expect(getBuiltinTest('builtin-nope')).toBeNull();
  });
});
