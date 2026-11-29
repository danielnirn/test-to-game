import { useEffect, useRef } from 'react';

import { parseScore, Score } from '../lib/scores';
import { withSpeakBridge } from './speakBridge';

/** Web version: a sandboxed iframe (scripts only, no access to the app's page or storage). */
export function GamePlayer({ html, onScore }: { html: string; onScore?: (score: Score) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== 'score') return;
      const score = parseScore(e.data.score, e.data.total);
      if (score) onScore?.(score);
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onScore]);

  return (
    <iframe
      ref={frame}
      title="game"
      sandbox="allow-scripts"
      srcDoc={withSpeakBridge(html)}
      style={{ flex: 1, width: '100%', height: '100%', border: 0, background: '#fff' }}
    />
  );
}
