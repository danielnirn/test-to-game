import { Share } from 'react-native';

import { kidLink } from './kidLink';
import { Test } from './types';

/** Shares a link the child opens in a browser to play; the results come back to the parent's report. */
export async function sendToKid(test: Pick<Test, 'title' | 'shareCode'>): Promise<void> {
  const link = kidLink(test.shareCode);
  try {
    await Share.share({ message: `משחק בשבילך: "${test.title}" 🎮\n${link}` });
  } catch {
    // Where sharing is not possible, the screen shows the link itself.
    throw new Error(`הקישור לילד: ${link}`);
  }
}
