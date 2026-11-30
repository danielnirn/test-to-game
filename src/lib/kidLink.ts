import { Platform } from 'react-native';

/** Where the web version of the app lives; used to build links from inside the native app. */
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'https://danielnirn.github.io/test-to-game';

/** A link that opens the game in a browser for a child: no app and no sign-in needed. */
export function kidLink(shareCode: string): string {
  const base = Platform.OS === 'web' ? window.location.origin + (process.env.EXPO_BASE_URL ?? '') : WEB_URL;
  return `${base}/k/${shareCode}`;
}
