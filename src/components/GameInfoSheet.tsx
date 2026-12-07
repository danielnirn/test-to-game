import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../lib/auth';
import { ltrMath } from '../lib/bidi';
import { GameInfo, gameInfo } from '../lib/gameInfo';
import { loadTest, store } from '../lib/store';
import { gameLook, SUBJECT_LABELS, Test } from '../lib/types';
import { Button, colors, font, Icon, rtl } from './ui';

/** Why a parent reports a game, kept short so it reads as a choice of chips. */
export const REPORT_REASONS = ['תוכן לא מתאים לילדים', 'פרטים אישיים של ילד או של מישהו אחר', 'שגיאות או מידע מטעה', 'אחר'];

/**
 * A bottom sheet about a library game: what it practises and one of its questions. For a game another parent
 * published, it also offers to report the game or hide that parent's games (App Store guideline 1.2);
 * `onHidden` runs after either, so the library can drop what is now hidden.
 */
export function GameInfoSheet({ test, onClose, onPlay, onHidden }: { test: Test | null; onClose: () => void; onPlay: (test: Test) => void; onHidden?: () => void }) {
  const { user } = useAuth();
  // undefined while loading, null when the game holds no readable content.
  const [info, setInfo] = useState<GameInfo | null | undefined>(undefined);
  /** Reporting or hiding: the step the parent is on, and what happened. */
  const [step, setStep] = useState<'report' | 'block' | 'busy' | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => {
    if (!test) return;
    let live = true;
    loadTest(test.id)
      .then((full) => live && setInfo(gameInfo(full?.html)))
      .catch(() => live && setInfo(null));
    return () => {
      live = false;
      setInfo(undefined);
      // The next game opens without the last one's report step or message.
      setStep(null);
      setDone(null);
      setFailure(null);
    };
  }, [test]);

  if (!test) return null;
  const look = gameLook(test);
  const byOtherParent = test.ownerId !== 'builtin' && test.ownerId !== user?.id;

  async function moderate(action: () => Promise<void>, thanks: string) {
    setStep('busy');
    setFailure(null);
    try {
      await action();
      setDone(thanks);
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'הפעולה נכשלה, נסו שוב');
    }
    setStep(null);
  }

  if (done) {
    return (
      <Modal visible transparent animationType="fade" onRequestClose={onHidden ?? onClose}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={[styles.title, rtl, { paddingLeft: 0 }]}>{done}</Text>
            <Button title="סגירה" variant="soft" big onPress={onHidden ?? onClose} />
          </View>
        </View>
      </Modal>
    );
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <Pressable accessibilityRole="button" accessibilityLabel="סגירה" hitSlop={8} onPress={onClose} style={styles.close}>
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
          {step === 'report' ? (
            <View style={styles.moderation}>
              <Text style={[styles.sampleQ, rtl]}>מה הבעיה במשחק?</Text>
              {REPORT_REASONS.map((reason) => (
                <Button
                  key={reason}
                  title={reason}
                  variant="soft"
                  onPress={() => moderate(() => store.reportTest(test.id, reason), 'תודה על הדיווח. המשחק הוסתר אצלכם, ואנחנו נבדוק אותו.')}
                />
              ))}
              <Pressable accessibilityRole="button" onPress={() => setStep(null)}>
                <Text style={styles.modLink}>ביטול</Text>
              </Pressable>
            </View>
          ) : step === 'block' ? (
            <View style={styles.moderation}>
              <Text style={[styles.optionText, rtl]}>כל המשחקים של ההורה שיצר את המשחק הזה יוסתרו מהמאגר שלכם. ההורה לא יקבל על כך הודעה.</Text>
              <Button
                title="להסתיר את המשחקים שלו"
                variant="danger"
                onPress={() => moderate(() => store.blockOwner(test.ownerId), 'המשחקים של ההורה הזה הוסתרו מהמאגר שלכם.')}
              />
              <Pressable accessibilityRole="button" onPress={() => setStep(null)}>
                <Text style={styles.modLink}>ביטול</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Button title="לשחק" icon="play" variant="create" big disabled={step === 'busy'} onPress={() => onPlay(test)} />
              {byOtherParent && (
                <View style={styles.modRow}>
                  <Pressable accessibilityRole="button" disabled={step === 'busy'} onPress={() => setStep('report')}>
                    <Text style={styles.modLink}>דיווח על המשחק</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" disabled={step === 'busy'} onPress={() => setStep('block')}>
                    <Text style={styles.modLink}>הסתרת המשחקים של ההורה הזה</Text>
                  </Pressable>
                </View>
              )}
            </>
          )}
          {failure && <Text style={[styles.failure, rtl]}>{failure}</Text>}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30,27,75,0.55)', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 600, maxHeight: '85%', alignSelf: 'center', backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 26, gap: 14 },
  close: { position: 'absolute', top: 16, left: 16, zIndex: 1 },
  title: { fontSize: 20, fontFamily: font.black, color: colors.text, paddingLeft: 28 },
  meta: { fontSize: 14, fontFamily: font.medium, color: colors.muted, marginTop: -6 },
  topics: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  topic: { backgroundColor: '#ECE8FF', borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  topicText: { fontSize: 13, fontFamily: font.bold, color: colors.blue },
  sample: { backgroundColor: '#F5F3FF', borderRadius: 18, padding: 14, gap: 8 },
  sampleLabel: { fontSize: 13, fontFamily: font.bold, color: colors.muted },
  sampleQ: { fontSize: 17, fontFamily: font.extraBold, color: colors.text },
  option: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, paddingVertical: 8, paddingHorizontal: 12 },
  optionRight: { borderColor: colors.green, backgroundColor: '#E7F8EE' },
  optionText: { flex: 1, fontSize: 15, fontFamily: font.regular, color: colors.text },
  moderation: { gap: 8 },
  modRow: { flexDirection: 'row-reverse', justifyContent: 'center', flexWrap: 'wrap', columnGap: 18, rowGap: 6 },
  modLink: { fontSize: 14, fontFamily: font.medium, color: colors.muted, textDecorationLine: 'underline', textAlign: 'center', paddingVertical: 4 },
  failure: { fontSize: 14, fontFamily: font.medium, color: colors.danger, textAlign: 'center' },
});
