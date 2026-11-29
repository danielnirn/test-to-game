import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { offlineFileName, offlineHtml } from './offlineGame';
import { Test } from './types';

/** Opens the system share sheet (WhatsApp, mail, AirDrop...) with the game as an HTML file. */
export async function shareOffline(test: Test): Promise<void> {
  const file = new File(Paths.cache, offlineFileName(test.title));
  file.create({ overwrite: true });
  await file.write(offlineHtml(test));
  await Sharing.shareAsync(file.uri, { mimeType: 'text/html', UTI: 'public.html', dialogTitle: test.title });
}
