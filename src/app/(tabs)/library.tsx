import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Background, colors, font, images, rtl, ScreenHeader, TestCard } from '../../components/ui';
import { BUILTIN_TESTS } from '../../lib/builtinGames';
import { getScores, Scores } from '../../lib/scores';
import { listLibraryWithBuiltins } from '../../lib/store';
import { Subject, SUBJECT_LABELS, Test } from '../../lib/types';

const FILTERS: (Subject | 'all')[] = ['all', 'language', 'math', 'english', 'reading', 'other'];

export default function Library() {
  const router = useRouter();
  const [tests, setTests] = useState<Test[]>(BUILTIN_TESTS);
  const [scores, setScores] = useState<Scores>({});
  const [filter, setFilter] = useState<Subject | 'all'>('all');

  useFocusEffect(
    useCallback(() => {
      listLibraryWithBuiltins()
        .then(setTests)
        .catch(() => setTests(BUILTIN_TESTS));
      getScores().then(setScores).catch(() => setScores({}));
    }, []),
  );

  const visible = tests.filter((t) => filter === 'all' || t.subject === filter);

  return (
    <Background>
      <ScreenHeader title="מאגר מוכן" icon={images.book} />
      <View style={styles.chips}>
        {FILTERS.map((f) => (
          <Pressable key={f} onPress={() => setFilter(f)} style={[styles.chip, filter === f && styles.chipActive]}>
            <Text style={[styles.chipText, filter === f && { color: '#fff' }]}>{f === 'all' ? 'הכול' : SUBJECT_LABELS[f]}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {visible.length === 0 && <Text style={[styles.empty, rtl]}>אין עדיין משחקונים בנושא הזה.</Text>}
        {visible.map((t) => (
          <TestCard key={t.id} test={t} score={scores[t.id]} onPlay={() => router.push(`/play/${t.id}`)} />
        ))}
      </ScrollView>
    </Background>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 12, width: '100%', maxWidth: 600, alignSelf: 'center' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 9999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  chipText: { fontSize: 14, fontFamily: font.medium, color: colors.text },
  content: { paddingHorizontal: 16, paddingBottom: 40, width: '100%', maxWidth: 600, alignSelf: 'center' },
  empty: { color: colors.muted, fontSize: 15, fontFamily: font.regular, marginTop: 20 },
});
