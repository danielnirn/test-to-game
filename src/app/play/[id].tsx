import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GamePlayer } from '../../components/GamePlayer';
import { colors, font, IconButton, rtl } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { ltrMath } from '../../lib/bidi';
import { Answer } from '../../lib/report';
import { saveScore, Score } from '../../lib/scores';
import { loadTest, store } from '../../lib/store';
import { Test } from '../../lib/types';

export default function Play() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [test, setTest] = useState<Test | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadTest(id)
      .then((t) => (t?.html ? setTest(t) : setFailed(true)))
      .catch(() => setFailed(true));
  }, [id]);

  const onScore = useCallback(
    (score: Score, answers: Answer[]) => {
      void saveScore(id, score);
      // Games I created also feed my report when played on my own device.
      if (test && user && test.ownerId === user.id) {
        store.submitAttempt(test.shareCode, 'במכשיר שלי', score, answers).catch(() => {});
      }
    },
    [id, test, user],
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, rtl]} numberOfLines={1}>
          {ltrMath(test?.title ?? '')}
        </Text>
        <IconButton icon="close" label="סגירה" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
      {test?.html ? (
        <GamePlayer html={test.html} onScore={onScore} />
      ) : (
        <View style={styles.center}>
          {failed ? <Text style={[styles.failed, rtl]}>המשחקון לא נמצא.</Text> : <ActivityIndicator size="large" color={colors.blue} />}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgTop },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  title: { flex: 1, fontSize: 18, fontFamily: font.black, color: colors.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  failed: { fontSize: 16, fontFamily: font.regular, color: colors.muted },
});
