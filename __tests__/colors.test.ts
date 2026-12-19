import { colors, PALETTES, themeFrom } from '../src/components/colors';

describe('app themes', () => {
  it('uses purple unless white was picked', () => {
    expect(themeFrom('white')).toBe('white');
    expect(themeFrom('purple')).toBe('purple');
    expect(themeFrom(null)).toBe('purple');
    expect(themeFrom('blue')).toBe('purple');
    expect(colors).toBe(PALETTES.purple);
  });

  it('gives both themes every colour, with the same dark outline', () => {
    expect(Object.keys(PALETTES.white).sort()).toEqual(Object.keys(PALETTES.purple).sort());
    expect(PALETTES.white.ink).toBe(PALETTES.purple.ink);
    expect(PALETTES.white.dark).toBe(false);
    expect(PALETTES.purple.dark).toBe(true);
  });
});
