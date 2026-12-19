/**
 * The app's colours. Both themes share the games' chunky pieces (outlined buttons, tags, panels);
 * the parent picks the background they sit on: the purple night of the games, or clean white paper.
 */
export type AppTheme = 'purple' | 'white';

const purple = {
  /** Whether the page is dark, for the status bar and the bar above a game. */
  dark: true,
  /** The page under the rays. */
  bgTop: '#33197F',
  bgBottom: '#33197F',
  /** What the page is drawn with on the web, on top of `bgTop`. */
  pattern: [
    'radial-gradient(140% 90% at 50% 30%, transparent 45%, rgba(4,14,50,0.6) 100%)',
    'radial-gradient(75% 55% at 50% 18%, transparent 0%, #5E34CF 95%)',
    'repeating-conic-gradient(from 0deg at 50% 18%, rgba(255,255,255,0.035) 0 14deg, transparent 14deg 28deg)',
    'radial-gradient(90% 60% at 50% 18%, #8F63F7 0%, #5E34CF 50%, #33197F 100%)',
  ].join(', '),
  patternSize: 'auto',
  /** Panels: cards and the shop's packs. */
  card: '#6340D6',
  sheet: '#5733BE',
  bar: '#241063',
  /** The dark outline around every piece. */
  border: '#10184A',
  ink: '#10184A',
  /** A raised surface on a panel: tiles, segmented controls. */
  raised: '#4E2DB0',
  /** The thin light ring that lifts a piece off the background. */
  rim: 'rgba(200,175,255,0.45)',
  /** Screen titles, outlined in ink. */
  title: '#FFFFFF',
  text: '#FFFFFF',
  muted: '#D8CCFF',
  /** The accent for links, icons and the selected thing. */
  blue: '#FFD84A',
  blueDark: '#E08A00',
  blueSoft: '#4E2DB0',
  /** The purple of the app's own buttons. */
  purple: '#7442EE',
  purpleDark: '#4A22C2',
  /** Small tags: filters, ideas, grades. */
  tag: '#5A5E95',
  tagBevel: '#3A3D66',
  tagText: '#FFFFFF',
  green: '#53CE17',
  greenDark: '#2D8F07',
  yellow: '#FAC602',
  yellowDark: '#E08A00',
  yellowInk: '#10184A',
  orange: '#FF8A3D',
  danger: '#FF8A8C',
  dangerSoft: '#7A1F3D',
  parentBubble: '#8E66FF',
  /** Fields the parent types into stay light, as in the game's question card. */
  field: '#ECE4FD',
  fieldText: '#10184A',
  fieldMuted: '#6A6488',
  /** The bottom edge of a light button. */
  softBevel: '#C0AEEE',
  /** An empty star, an empty bar, a switch that is off. */
  off: '#8C7FC0',
  /** A message that something worked. */
  okSoft: 'rgba(83,206,23,0.22)',
};

export type Palette = typeof purple;

const white: Palette = {
  ...purple,
  dark: false,
  bgTop: '#FFF9F0',
  bgBottom: '#FFF9F0',
  pattern: 'radial-gradient(circle, rgba(106,61,240,0.07) 1.4px, transparent 1.8px)',
  patternSize: '22px 22px',
  card: '#FFFFFF',
  sheet: '#FFFDF9',
  bar: '#FFFFFF',
  raised: '#EFE9DF',
  rim: 'rgba(106,61,240,0.14)',
  title: '#6A3DF0',
  text: '#121B43',
  muted: '#605F72',
  blue: '#582BD1',
  blueDark: '#3B22C9',
  blueSoft: '#EDE8FF',
  tag: '#FFFFFF',
  tagBevel: '#E4DDD1',
  tagText: '#10184A',
  orange: '#C2410C',
  danger: '#C2302A',
  dangerSoft: '#FFE4E2',
  parentBubble: '#582BD1',
  field: '#FFFFFF',
  fieldMuted: '#8A8799',
  softBevel: '#DCD6EA',
  off: '#D7D1C8',
  okSoft: '#E7F8EE',
};

export const PALETTES: Record<AppTheme, Palette> = { purple, white };

const THEME_KEY = 'ttg.theme';

/** The theme a saved value names; purple, the default, for anything else. */
export function themeFrom(saved: string | null | undefined): AppTheme {
  return saved === 'white' ? 'white' : 'purple';
}

function savedTheme(): AppTheme {
  try {
    return themeFrom(typeof localStorage === 'undefined' ? null : localStorage.getItem(THEME_KEY));
  } catch {
    return 'purple';
  }
}

/** The theme this device uses, read once when the app starts. */
export const appTheme: AppTheme = savedTheme();

/** Saves the parent's choice and reloads, since every screen's styles are made from the colours at start. Web only. */
export function setAppTheme(theme: AppTheme) {
  if (theme === appTheme || typeof localStorage === 'undefined') return;
  localStorage.setItem(THEME_KEY, theme);
  window.location.reload();
}

export const colors: Palette = PALETTES[appTheme];
