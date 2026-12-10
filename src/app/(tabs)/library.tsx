import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { GameInfoSheet } from '../../components/GameInfoSheet';
import { Background, Button, colors, font, rtl, ScreenHeader, SearchBox, TestCard, pressedStyle } from '../../components/ui';
import { BUILTIN_TESTS } from '../../lib/builtinGames';
import { getScores, Scores } from '../../lib/scores';
import { searchTests } from '../../lib/search';
import { listLibraryWithBuiltins, store } from '../../lib/store';
import { Subject, SUBJECT_LABELS, Test } from '../../lib/types';

const FILTERS: (Subject | 'all')[] = ['all', 'language', 'math', 'english', 'reading', 'other'];
/** Short names, so all the filters fit in one row. */
const FILTER_LABELS: Partial<Record<Subject | 'all', string>> = { all: 'הכול', reading: 'קריאה' };

export default function Library() {
  const router = useRouter();
  /** Opens a game, and counts it for the dashboard (the server skips my own games). */
  const play = (t: Test) => {
    void store.logLibraryPlay(t.id, 'library');
    router.push(`/play/${t.id}`);
  };
  const [tests, setTests] = useState<Test[]>(BUILTIN_TESTS);
  const [scores, setScores] = useState<Scores>({});
  const [filter, setFilter] = useState<Subject | 'all'>('all');
  const [query, setQuery] = useState('');
  /** The game whose details are open. */
  const [info, setInfo] = useState<Test | null>(null);

  useFocusEffect(
    useCallback(() => {
      listLibraryWithBuiltins()
        .then(setTests)
        .catch(() => setTests(BUILTIN_TESTS));
      getScores().then(setScores).catch(() => setScores({}));
    }, []),
  );

  const visible = searchTests(
    tests.filter((t) => filter === 'all' || t.subject === filter),
    query,
  );

  return (
    <Background>
      <ScreenHeader title="מאגר מוכן" />
      <View style={styles.filtersWrap}>
      <SearchBox value={query} onChange={setQuery} />
      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <Pressable
            key={f}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === f }}
            onPress={() => setFilter(f)}
            style={({ pressed }) => [[styles.filter, filter === f && styles.filterOn], pressed && pressedStyle]}>
            <Text numberOfLines={1} style={[styles.filterText, filter === f && styles.filterTextOn]}>
              {FILTER_LABELS[f] ?? SUBJECT_LABELS[f as Subject]}
            </Text>
          </Pressable>
        ))}
      </View>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {visible.length === 0 && <Text style={[styles.empty, rtl]}>{query.trim() ? 'לא נמצאו משחקונים שמתאימים לחיפוש.' : 'אין עדיין משחקונים בנושא הזה.'}</Text>}
        {visible.map((t) => (
          <TestCard key={t.id} test={t} score={scores[t.id]} hideUnplayed onPlay={() => play(t)}>
            <View style={styles.actions}>
              <Button title="לשחק" icon="play" variant="create" style={{ flex: 1 }} onPress={() => play(t)} />
              <Button title="מידע נוסף" variant="soft" onPress={() => setInfo(t)} />
            </View>
          </TestCard>
        ))}
      </ScrollView>
      <GameInfoSheet
        test={info}
        onClose={() => setInfo(null)}
        onPlay={(t) => {
          setInfo(null);
          play(t);
        }}
      />
    </Background>
  );
}

const styles = StyleSheet.create({
  // One row of equal segments, like a switch between subjects.
  filtersWrap: { gap: 10, paddingHorizontal: 16, paddingBottom: 12, width: '100%', maxWidth: 600, alignSelf: 'center' },
  filters: { flexDirection: 'row-reverse', padding: 4, borderRadius: 14, backgroundColor: colors.raised },
  filter: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  filterOn: { backgroundColor: colors.card, shadowColor: colors.text, shadowOpacity: 0.12, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  filterText: { fontSize: 13, fontFamily: font.medium, color: colors.muted },
  filterTextOn: { fontFamily: font.bold, color: colors.blue },
  actions: { flexDirection: 'row-reverse', gap: 8 },
  content: { paddingHorizontal: 16, paddingBottom: 40, width: '100%', maxWidth: 600, alignSelf: 'center' },
  empty: { color: colors.muted, fontSize: 15, fontFamily: font.regular, marginTop: 20 },
});
