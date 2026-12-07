import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ltrMath } from '../lib/bidi';
import { GameInfo, gameInfo } from '../lib/gameInfo';
import { loadTest } from '../lib/store';
import { gameLook, SUBJECT_LABELS, Test } from '../lib/types';
import { Button, colors, font, Icon, rtl, pressedStyle } from './ui';

/** A bottom sheet about a library game: what it practises and one of its questions. */
export function GameInfoSheet({ test, onClose, onPlay }: { test: Test | null; onClose: () => void; onPlay: (test: Test) => void }) {
  // undefined while loading, null when the game holds no readable content.
  const [info, setInfo] = useState<GameInfo | null | undefined>(undefined);
  useEffect(() => {
    if (!test) return;
    let live = true;
    loadTest(test.id)
      .then((full) => live && setInfo(gameInfo(full?.html)))
      .catch(() => live && setInfo(null));
    return () => {
      live = false;
      setInfo(undefined);
    };
  }, [test]);

  if (!test) return null;
  const look = gameLook(test);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <Pressable accessibilityRole="button" accessibilityLabel="סגירה" hitSlop={8} onPress={onClose} style={({ pressed }) => [styles.close, pressed && pressedStyle]}>
            <Icon name="close" size={18} color={colors.muted} />
          </Pressable>
          <ScrollView contentContainerStyle={{ gap: 12 }}>
            <Text style={[styles.title, rtl]}>{ltrMath(test.title)}</Text>
            <Text style={[styles.meta, rtl]}>
              {SUBJECT_LABELS[test.subject] ?? SUBJECT_LABELS.other}
              {test.grade ? ` · כיתה ${test.grade}` : ''}
              {info ? ` · ${info.questions} שאלות` : ''}
            </Text>
            {!!look && <Text style={[styles.meta, rtl]}>{look}</Text>}
            {info === undefined && <ActivityIndicator color={colors.blue} />}
            {!!info?.topics.length && (
              <View style={styles.topics}>
                {info.topics.map((t) => (
                  <View key={t} style={styles.topic}>
                    <Text style={styles.topicText}>{ltrMath(t)}</Text>
                  </View>
                ))}
              </View>
            )}
            {info?.sample && (
              <View style={styles.sample}>
                <Text style={[styles.sampleLabel, rtl]}>שאלה לדוגמה</Text>
                <Text style={[styles.sampleQ, rtl]}>{ltrMath(info.sample.q)}</Text>
                {info.sample.options.map((o, i) => (
                  <View key={i} style={[styles.option, i === info.sample!.answer && styles.optionRight]}>
                    {i === info.sample!.answer && <Icon name="check" size={16} color={colors.greenDark} />}
                    <Text style={[styles.optionText, rtl, i === info.sample!.answer && { color: colors.greenDark, fontFamily: font.bold }]}>{ltrMath(o)}</Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
          <Button title="לשחק" icon="play" variant="create" big onPress={() => onPlay(test)} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(31,27,22,0.5)', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 600, maxHeight: '85%', alignSelf: 'center', backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 26, gap: 14 },
  close: { position: 'absolute', top: 16, left: 16, zIndex: 1 },
  title: { fontSize: 20, fontFamily: font.bold, color: colors.text, paddingLeft: 28 },
  meta: { fontSize: 14, fontFamily: font.medium, color: colors.muted, marginTop: -6 },
  topics: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  topic: { backgroundColor: '#ECE8FF', borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  topicText: { fontSize: 13, fontFamily: font.bold, color: colors.blue },
  sample: { backgroundColor: colors.bgTop, borderRadius: 18, padding: 14, gap: 8 },
  sampleLabel: { fontSize: 13, fontFamily: font.bold, color: colors.muted },
  sampleQ: { fontSize: 17, fontFamily: font.bold, color: colors.text },
  option: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, paddingVertical: 8, paddingHorizontal: 12 },
  optionRight: { borderColor: colors.green, backgroundColor: '#E7F8EE' },
  optionText: { flex: 1, fontSize: 15, fontFamily: font.regular, color: colors.text },
});
