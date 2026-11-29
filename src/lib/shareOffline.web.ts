import { offlineFileName, offlineHtml } from './offlineGame';
import { Test } from './types';

/** Web: shares the HTML file through the browser's share sheet when it can, otherwise downloads it. */
export async function shareOffline(test: Test): Promise<void> {
  const name = offlineFileName(test.title);
  const file = new File([offlineHtml(test)], name, { type: 'text/html' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: test.title });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
