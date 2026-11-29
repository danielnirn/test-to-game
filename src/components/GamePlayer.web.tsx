import { withSpeakBridge } from './speakBridge';

/** Web version: a sandboxed iframe (scripts only, no access to the app's page or storage). */
export function GamePlayer({ html }: { html: string }) {
  return (
    <iframe
      title="game"
      sandbox="allow-scripts"
      srcDoc={withSpeakBridge(html)}
      style={{ flex: 1, width: '100%', height: '100%', border: 0, background: '#fff' }}
    />
  );
}
