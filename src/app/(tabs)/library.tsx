import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { GameInfoSheet } from '../../components/GameInfoSheet';
import { Background, Button, colors, font, images, rtl, ScreenHeader, SearchBox, TestCard, pressedStyle } from '../../components/ui';
import { BUILTIN_TESTS } from '../../lib/builtinGames';
import { getScores, Scores } from '../../lib/scores';
import { searchTests } from '../../lib/search';
import { listLibraryWithBuiltins, store } from '../../lib/store';
import { Subject, SUBJECT_LABELS, Test } from '../../lib/types';
import { useLogView } from '../../lib/visits';

const FILTERS: (Subject | 'all')[] = ['all', 'math', 'language', 'english', 'reading', 'other'];
/** Short names for the filters. */
const FILTER_LABELS: Partial<Record<Subject | 'all', string>> = { all: 'הכול', reading: 'קריאה' };

export default function Library() {
  useLogView('library');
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

  const load = useCallback(() => {
    listLibraryWithBuiltins()
      .then(setTests)
      .catch(() => setTests(BUILTIN_TESTS));
    getScores().then(setScores).catch(() => setScores({}));
  }, []);
  useFocusEffect(load);

  const visible = searchTests(
    tests.filter((t) => filter === 'all' || t.subject === filter),
    query,
  );

  return (
    <Background>
      <ScreenHeader title="מאגר מוכן">
        <Image source={images.books} style={{ width: 60, height: 60, marginVertical: -8 }} resizeMode="contain" />
      </ScreenHeader>
      <View style={styles.filtersWrap}>
      <SearchBox value={query} onChange={setQuery} />
      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <Pressable
            key={f}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === f }}
            onPress={() => setFilter(f)}
            style={({ pressed }) => [styles.filter, filter === f && styles.filterOn, pressed && pressedStyle]}>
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
              <Button title="מידע נוסף" variant="soft" style={{ flex: 1 }} onPress={() => setInfo(t)} />
            </View>
          </TestCard>
        ))}
      </ScrollView>
      <GameInfoSheet
        test={info}
        onClose={() => setInfo(null)}
        onHidden={() => {
          setInfo(null);
          load();
        }}
        onPlay={(t) => {
          setInfo(null);
          play(t);
        }}
      />
    </Background>
  );
}

const styles = StyleSheet.create({
  filtersWrap: { gap: 10, paddingHorizontal: 18, paddingBottom: 12, width: '100%', maxWidth: 600, alignSelf: 'center' },
  filters: { flexDirection: 'row-reverse', gap: 5 },
  filter: { flexGrow: 1, flexShrink: 1, minHeight: 40, paddingHorizontal: 4, borderRadius: 12, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.tag, boxShadow: `inset 0 -3px 0 ${colors.tagBevel}, 0 0 0 2px ${colors.rim}`, alignItems: 'center', justifyContent: 'center' },
  filterOn: { backgroundColor: colors.yellow, boxShadow: `inset 0 -3px 0 ${colors.yellowDark}` },
  filterText: { fontSize: 14, fontFamily: font.extraBold, color: colors.tagText },
  filterTextOn: { color: colors.ink },
  actions: { flexDirection: 'row-reverse', gap: 8 },
  content: { paddingHorizontal: 18, paddingBottom: 32, width: '100%', maxWidth: 600, alignSelf: 'center' },
  empty: { color: colors.muted, fontSize: 15, fontFamily: font.regular, marginTop: 20 },
});
