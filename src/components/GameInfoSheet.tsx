import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../lib/auth';
import { ltrMath } from '../lib/bidi';
import { GameInfo, gameInfo } from '../lib/gameInfo';
import { loadTest, store } from '../lib/store';
import { gameLook, gameMeta, Test } from '../lib/types';
import { Button, cardStyle, colors, font, Icon, LinkButton, rtl, Sheet } from './ui';

/** Why a parent reports a game: one tap each. */
export const REPORT_REASONS = ['תוכן לא מתאים לילדים', 'פרטים אישיים של ילד או של מישהו אחר', 'שגיאות או מידע מטעה', 'אחר'];

/**
 * A bottom sheet about a library game: what it practises and one of its questions. For a game another parent
 * published, it also offers to report the game or hide that parent's games (App Store guideline 1.2);
 * `onHidden` runs after either, so the library can drop what is now hidden.
 */
export function GameInfoSheet({ test, onClose, onPlay, onHidden }: { test: Test | null; onClose: () => void; onPlay: (test: Test) => void; onHidden: () => void }) {
  const { user } = useAuth();
  /** Reporting or hiding: the step the parent is on, and what happened. */
  const [step, setStep] = useState<'report' | 'block' | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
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
      // The next game opens without the last one's report step or message.
      setStep(null);
      setDone(null);
      setFailure(null);
    };
  }, [test]);

  if (!test) return null;
  // The world's name without its emoji.
  const look = gameLook(test).replace(/^\p{Extended_Pictographic}\uFE0F?\s/u, '');
  const byOtherParent = test.ownerId !== 'builtin' && test.ownerId !== user?.id;

  async function moderate(action: () => Promise<void>, thanks: string) {
    setBusy(true);
    setFailure(null);
    try {
      await action();
      setDone(thanks);
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'הפעולה נכשלה, נסו שוב');
    }
    setBusy(false);
  }

  if (done) {
    return (
      <Sheet visible title="תודה" onClose={onHidden} footer={<View style={styles.footer}><Button title="חזרה למאגר" variant="primary" big onPress={onHidden} /></View>}>
        <Text style={[styles.note, rtl]}>{done}</Text>
      </Sheet>
    );
  }
  if (step) {
    return (
      <Sheet
        visible
        title={step === 'report' ? 'מה הבעיה במשחק?' : 'להסתיר את המשחקים?'}
        onClose={onClose}
        footer={<View style={styles.footer}><Button title="ביטול" variant="soft" big disabled={busy} onPress={() => (setStep(null), setFailure(null))} /></View>}>
        {step === 'report' ? (
          REPORT_REASONS.map((reason) => (
            <Button key={reason} title={reason} variant="primary" disabled={busy} onPress={() => moderate(() => store.reportTest(test.id, reason), 'הדיווח נשלח. המשחק הוסתר אצלכם, ואנחנו נבדוק אותו.')} />
          ))
        ) : (
          <>
            <Text style={[styles.note, rtl]}>כל המשחקים של ההורה שיצר את המשחק הזה יוסתרו מהמאגר שלכם. ההורה לא יקבל על כך הודעה.</Text>
            <Button title="להסתיר את המשחקים שלו" variant="danger" disabled={busy} onPress={() => moderate(() => store.blockOwner(test.ownerId), 'המשחקים של ההורה הזה הוסתרו מהמאגר שלכם.')} />
          </>
        )}
        {failure && <Text style={[styles.failure, rtl]}>{failure}</Text>}
      </Sheet>
    );
  }
  return (
    <Sheet
      visible
      title={ltrMath(test.title)}
      onClose={onClose}
      footer={
        <View style={styles.footer}>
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
      {byOtherParent && (
        <View style={styles.moderation}>
          <LinkButton title="דיווח על המשחק" onPress={() => setStep('report')} />
          <LinkButton title="הסתרת המשחקים של ההורה הזה" onPress={() => setStep('block')} />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: 20 },
  moderation: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'center', columnGap: 18 },
  note: { fontSize: 16, lineHeight: 24, fontFamily: font.regular, color: colors.text },
  failure: { fontSize: 14, fontFamily: font.medium, color: colors.danger },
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
