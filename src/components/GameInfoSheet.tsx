import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ltrMath } from '../lib/bidi';
import { GameInfo, gameInfo } from '../lib/gameInfo';
import { loadTest } from '../lib/store';
import { gameLook, gameMeta, Test } from '../lib/types';
import { Button, cardStyle, colors, font, Icon, rtl, Sheet } from './ui';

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
  // The world's name without its emoji.
  const look = gameLook(test).replace(/^\p{Extended_Pictographic}\uFE0F?\s/u, '');
  return (
    <Sheet
      visible
      title={ltrMath(test.title)}
      onClose={onClose}
      footer={
        <View style={{ paddingHorizontal: 20 }}>
          <Button title="לשחק" icon="play" variant="create" big onPress={() => onPlay(test)} />
        </View>
      }>
      <Text style={[styles.meta, rtl]}>
        {gameMeta(test)}
        {info ? ` · ${info.questions} שאלות` : ''}
      </Text>
      {!!look && <Text style={[styles.meta, rtl, { marginTop: -12 }]}>{look}</Text>}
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
        <View style={[cardStyle, styles.sample]}>
          <Text style={[styles.sampleLabel, rtl]}>שאלה לדוגמה</Text>
          <Text style={[styles.sampleQ, rtl]}>{ltrMath(info.sample.q)}</Text>
          {info.sample.options.map((o, i) => (
            <View key={i} style={[styles.option, i === info.sample!.answer && styles.optionRight]}>
              {i === info.sample!.answer && <Icon name="check" size={16} color={colors.green} />}
              <Text style={[styles.optionText, rtl, i === info.sample!.answer && { color: colors.green, fontFamily: font.bold }]}>{ltrMath(o)}</Text>
            </View>
          ))}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  meta: { fontSize: 16, lineHeight: 24, fontFamily: font.regular, color: colors.muted },
  topics: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  topic: { backgroundColor: colors.tag, borderRadius: 11, borderWidth: 3, borderColor: colors.ink, paddingVertical: 3, paddingHorizontal: 10 },
  topicText: { fontSize: 14, fontFamily: font.extraBold, color: colors.tagText },
  sample: { padding: 16, gap: 12 },
  sampleLabel: { fontSize: 14, fontFamily: font.regular, color: colors.muted },
  sampleQ: { fontSize: 21, lineHeight: 28, fontFamily: font.bold, color: colors.text },
  option: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: colors.blueSoft, borderRadius: 14, borderWidth: 3, borderColor: colors.ink, padding: 12 },
  optionRight: { backgroundColor: colors.okSoft, borderColor: colors.green },
  optionText: { flex: 1, fontSize: 16, fontFamily: font.regular, color: colors.text },
});
