import { withSpeakBridge } from '../components/speakBridge';
import { Test } from './types';

/** A file name for the offline copy of a game: the title, without characters file systems reject. */
export function offlineFileName(title: string): string {
  const safe = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  return `${safe || 'משחקון'}.html`;
}

/**
 * The game as one standalone HTML file that opens in any browser with no internet and no app:
 * read-aloud falls back to the browser's own speech synthesis.
 */
export function offlineHtml(test: Test): string {
  if (!test.html) throw new Error('המשחקון לא נמצא');
  return withSpeakBridge(test.html);
}
