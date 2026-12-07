import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GamePlayer } from '../../components/GamePlayer';
import { Background, Button, cardStyle, colors, font, Mascot, rtl } from '../../components/ui';
import { ltrMath } from '../../lib/bidi';
import { Answer } from '../../lib/report';
import { Score } from '../../lib/scores';
import { store } from '../../lib/store';
import { Test } from '../../lib/types';

const NAME_KEY = 'ttg.player';

/** The child's screen, opened from a link the parent sent: type a name and play. No sign-in. */
export default function KidPlay() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [test, setTest] = useState<Test | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('');
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    store
      .getTestByCode(code)
      .then((t) => (t?.html ? setTest(t) : setFailed(true)))
      .catch(() => setFailed(true));
    AsyncStorage.getItem(NAME_KEY).then((saved) => saved && setName(saved), () => {});
  }, [code]);

  const onScore = useCallback(
    (score: Score, answers: Answer[]) => {
      // The game is the child's; a failed save should never interrupt it.
      store.submitAttempt(code, name, score, answers).catch(() => {});
    },
    [code, name],
  );

  function start() {
    AsyncStorage.setItem(NAME_KEY, name.trim()).catch(() => {});
    setPlaying(true);
  }

  if (playing && test?.html) {
    return (
      <SafeAreaView style={styles.game} edges={['top']}>
        <GamePlayer html={test.html} playerName={name} onScore={onScore} />
      </SafeAreaView>
    );
  }

  return (
    <Background>
      <SafeAreaView style={styles.center}>
        {failed ? (
          <Text style={[styles.text, rtl]}>לא מצאנו את המשחק הזה. בקשו מההורה לשלוח קישור חדש.</Text>
        ) : !test ? (
          <ActivityIndicator size="large" color={colors.blue} />
        ) : (
          <View style={[cardStyle, styles.card]}>
            <Mascot size={96} />
            <Text style={styles.title}>{ltrMath(test.title)}</Text>
            <Text style={styles.text}>איך קוראים לך?</Text>
            <TextInput
              style={[styles.input, rtl]}
              value={name}
              onChangeText={setName}
              placeholder="השם שלי"
              placeholderTextColor={colors.muted}
              maxLength={40}
              onSubmitEditing={() => name.trim() && start()}
            />
            <Button title="מתחילים" icon="play" variant="go" big disabled={!name.trim()} onPress={start} />
          </View>
        )}
      </SafeAreaView>
    </Background>
  );
}

const styles = StyleSheet.create({
  game: { flex: 1, backgroundColor: colors.card },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 420, padding: 22, gap: 14, alignItems: 'center' },
  title: { fontSize: 22, fontFamily: font.bold, color: colors.text, textAlign: 'center' },
  text: { fontSize: 16, fontFamily: font.medium, color: colors.muted, textAlign: 'center' },
  input: { alignSelf: 'stretch', borderWidth: 1.5, borderColor: colors.border, borderRadius: 9999, paddingHorizontal: 18, height: 50, fontSize: 17, fontFamily: font.regular, backgroundColor: '#F8FAFC', color: colors.text },
});
