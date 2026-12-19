import { ImageSourcePropType } from 'react-native';

import { gameWorld, WORLD_SKY } from '../lib/gameTemplate';
import { GAME_THEMES, Test } from '../lib/types';
import { colors } from './colors';

/** How each game world looks around the app: its picture, its soft tile colour, and how a game in it is called. */
const WORLDS: Record<string, { art: ImageSourcePropType; tint: string; where: string }> = {
  surprise: { art: require('../../assets/story/surprise.png'), tint: '#E5DAFA', where: '' },
  space: { art: require('../../assets/story/space.png'), tint: '#C5C2FC', where: 'בחלל' },
  football: { art: require('../../assets/story/football.png'), tint: '#B6ECD0', where: 'בעולם הכדורגל' },
  kingdom: { art: require('../../assets/story/kingdom.png'), tint: '#FFD0C2', where: 'בממלכה' },
  unicorns: { art: require('../../assets/story/unicorns.png'), tint: '#FBD4EE', where: 'עם חדי קרן' },
  dinosaurs: { art: require('../../assets/story/dinosaurs.png'), tint: '#E1EBAA', where: 'עם דינוזאורים' },
  animals: { art: require('../../assets/story/animals.png'), tint: '#FFE0A7', where: 'עם חיות' },
  sea: { art: require('../../assets/story/sea.png'), tint: '#B5E7FC', where: 'מתחת לים' },
};

type Look = Pick<Test, 'style' | 'theme'>;

/** The world's picture; none when the game's world is unknown, as in older and library games. */
export function worldArt(theme?: string | null): ImageSourcePropType | undefined {
  return theme ? WORLDS[theme]?.art : undefined;
}

export function worldTint(theme?: string | null): string {
  return (theme && WORLDS[theme]?.tint) || WORLDS.surprise.tint;
}

/** "חלל", without the emoji its label carries. */
export function worldName(theme?: string | null): string {
  return GAME_THEMES.find((t) => t.id === theme)?.label.replace(/^\S+\s/, '') ?? '';
}

/** "מסע בחלל": what a game in this world is called. Empty when its world says nothing. */
export function journey(test: Look): string {
  const where = test.theme ? WORLDS[test.theme]?.where : '';
  return where ? `${test.style === 'quiz' ? 'משחק' : 'מסע'} ${where}` : '';
}

/** The top of the running game's sky, so the bar above it continues the game. The app's own night for old games with a page of their own. */
export function gameSky(test?: Pick<Test, 'theme' | 'html'> | null): { bg: string; ink: string; dark: boolean } {
  if (!test?.html?.includes(',SKY=[')) return { bg: colors.bgTop, ink: colors.text, dark: colors.dark };
  return { bg: WORLD_SKY[gameWorld(test.theme)][0], ink: '#FFFFFF', dark: true };
}

/** The colours of the child's name screen: night sky for space, the world's soft colour for the others. */
export function worldSurface(test?: Look | null): { bg: string; ink: string; soft: string; dark: boolean } {
  if (test?.theme === 'space') return { bg: '#171044', ink: '#FFFFFF', soft: '#E5DFFF', dark: true };
  const known = !!test?.theme && test.theme in WORLDS;
  if (!known) return { bg: colors.bgTop, ink: colors.text, soft: colors.muted, dark: colors.dark };
  return { bg: worldTint(test.theme), ink: colors.ink, soft: colors.ink, dark: false };
}
