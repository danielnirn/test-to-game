import * as Speech from 'expo-speech';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';

import { Answer, parseAnswers } from '../lib/report';
import { parseScore, Score } from '../lib/scores';
import { withSpeakBridge } from './speakBridge';

/** Runs a game's HTML in an isolated WebView. The game cannot navigate away or reach the app. */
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
  useEffect(() => () => void Speech.stop(), []);

  return (
    <WebView
      style={styles.web}
      originWhitelist={['*']}
      source={{ html: withSpeakBridge(html, playerName) }}
      javaScriptEnabled
      domStorageEnabled={false}
      mediaPlaybackRequiresUserAction={false}
      allowsInlineMediaPlayback
      setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={(req) => req.url === 'about:blank' || req.url.startsWith('data:')}
      onMessage={(e) => {
        try {
          const msg = JSON.parse(e.nativeEvent.data);
          if (msg.type === 'speak' && typeof msg.text === 'string') {
            Speech.stop();
            Speech.speak(msg.text.slice(0, 1000), { language: typeof msg.lang === 'string' ? msg.lang : 'he-IL' });
          } else if (msg.type === 'score') {
            const score = parseScore(msg.score, msg.total);
            if (score) onScore?.(score, parseAnswers(msg.answers));
          }
        } catch {
          // Ignore messages that are not ours.
        }
      }}
    />
  );
}

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: '#fff' } });
