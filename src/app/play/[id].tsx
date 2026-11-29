import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GamePlayer } from '../../components/GamePlayer';
import { Button, colors, font, rtl } from '../../components/ui';
import { saveScore, Score } from '../../lib/scores';
import { loadTest } from '../../lib/store';
import { Test } from '../../lib/types';

export default function Play() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [test, setTest] = useState<Test | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadTest(id)
      .then((t) => (t?.html ? setTest(t) : setFailed(true)))
      .catch(() => setFailed(true));
  }, [id]);

  const onScore = useCallback((score: Score) => void saveScore(id, score), [id]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, rtl]} numberOfLines={1}>
          {test?.title ?? ''}
        </Text>
        <Button title="סגירה ✕" variant="soft" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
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
  screen: { flex: 1, backgroundColor: colors.card },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderColor: colors.border },
  title: { flex: 1, fontSize: 17, fontFamily: font.bold, color: colors.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  failed: { fontSize: 16, fontFamily: font.regular, color: colors.muted },
});
