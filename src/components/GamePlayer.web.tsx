import { useEffect, useRef } from 'react';

import { Answer, parseAnswers } from '../lib/report';
import { parseScore, Score } from '../lib/scores';
import { withSpeakBridge } from './speakBridge';

/** Web version: a sandboxed iframe (scripts only, no access to the app's page or storage). */
export function GamePlayer({
  html,
  playerName,
  onScore,
}: {
  html: string;
  /** The child's name, shown by the game; known when a child opened a play link. */
  playerName?: string;
  onScore?: (score: Score, answers: Answer[]) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== 'score') return;
      const score = parseScore(e.data.score, e.data.total);
      if (score) onScore?.(score, parseAnswers(e.data.answers));
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onScore]);

  return (
    <iframe
      ref={frame}
      title="game"
      sandbox="allow-scripts"
      srcDoc={withSpeakBridge(html, playerName)}
      style={{ flex: 1, width: '100%', height: '100%', border: 0, background: '#fff' }}
    />
  );
}
