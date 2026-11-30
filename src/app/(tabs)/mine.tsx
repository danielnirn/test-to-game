import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { APP_NAME, Background, Button, cardStyle, colors, font, images, rtl, ScreenHeader, TestCard } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { kidLink } from '../../lib/kidLink';
import { getScores, Scores } from '../../lib/scores';
import { shareOffline } from '../../lib/shareOffline';
import { loadTest, store } from '../../lib/store';
import { Test } from '../../lib/types';

export default function Mine() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [mine, setMine] = useState<Test[]>([]);
  const [shared, setShared] = useState<Test[]>([]);
  const [scores, setScores] = useState<Scores>({});
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    Promise.all([store.listMine(), store.listSharedWithMe(), getScores()])
      .then(([m, s, sc]) => {
        setMine(m);
        setShared(s);
        setScores(sc);
      })
      .catch(() => setMessage('טעינת המבחנים נכשלה'));
  }, []);
  useFocusEffect(load);

  async function run(action: () => Promise<unknown>, failure: string) {
    setMessage(null);
    try {
      await action();
      load();
    } catch (e) {
      setMessage(e instanceof Error && e.message ? e.message : failure);
    }
  }

  function share(test: Test) {
    Share.share({
      message: `הכנתי משחקון לימודי: "${test.title}".\nכדי לשחק בו, פתחו את האפליקציה "${APP_NAME}" והזינו במסך "המבחנים שלי" את קוד השיתוף: ${test.shareCode}`,
    }).catch(() => setMessage(`קוד השיתוף: ${test.shareCode}`));
  }

  /** A link the child opens in a browser to play; the results come back to the parent's report. */
  function sendToKid(test: Test) {
    const link = kidLink(test.shareCode);
    Share.share({ message: `משחק בשבילך: "${test.title}" 🎮\n${link}` }).catch(() => setMessage(`הקישור לילד: ${link}`));
  }

  /** Sends the game itself as an HTML file that plays offline, with no app needed. */
  async function sendFile(test: Test) {
    const full = await loadTest(test.id);
    if (!full) throw new Error('המשחקון לא נמצא');
    await shareOffline(full);
  }

  return (
    <Background>
      <ScreenHeader title="המבחנים שלי" icon={images.checklist} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        {mine.length === 0 && (
          <View style={[cardStyle, styles.emptyCard]}>
            <Text style={styles.empty}>עדיין לא יצרתם מבחנים. לחצו על הכפתור הכתום למטה כדי ליצור את הראשון.</Text>
          </View>
        )}
        {mine.map((t) => (
          <TestCard key={t.id} test={t} score={scores[t.id]} onPlay={() => router.push(`/play/${t.id}`)}>
            <Text style={[styles.hint, rtl]}>
              הילד יכול לשחק כאן בטלפון שלכם (&quot;לשחק!&quot;) או בטלפון שלו (&quot;שליחה לילד&quot;). בשני המקרים התוצאות נכנסות לדוח.
            </Text>
            <View style={styles.actions}>
              <Button title="👧 שליחה לילד" variant="primary" onPress={() => sendToKid(t)} />
              <Button title="📊 דוח" variant="soft" onPress={() => router.push(`/report/${t.id}`)} />
              <Button title="📤 קוד שיתוף" variant="soft" onPress={() => share(t)} />
              <Button title="📎 שליחת קובץ" variant="soft" onPress={() => run(() => sendFile(t), 'שליחת הקובץ נכשלה')} />
              <Button title="מחיקה" variant="danger" onPress={() => run(() => store.deleteTest(t.id), 'המחיקה נכשלה')} />
            </View>
            <View style={styles.publicRow}>
              <Text style={[styles.small, rtl, { flex: 1 }]}>קוד שיתוף: {t.shareCode}</Text>
              <Text style={styles.small}>במאגר הכללי</Text>
              <Switch
                trackColor={{ true: colors.green, false: colors.border }}
                value={t.isPublic}
                onValueChange={(v) => run(() => store.setPublic(t.id, v), 'העדכון נכשל')}
              />
            </View>
          </TestCard>
        ))}

        {shared.length > 0 && <Text style={[styles.section, rtl]}>שותפו איתי</Text>}
        {shared.map((t) => (
          <TestCard key={t.id} test={t} score={scores[t.id]} onPlay={() => router.push(`/play/${t.id}`)} />
        ))}

        <View style={[cardStyle, styles.codeCard]}>
          <Text style={[styles.codeTitle, rtl]}>קיבלתם קוד שיתוף מהורה אחר?</Text>
          <View style={styles.codeRow}>
            <Button
              title="הוספה"
              disabled={!code.trim()}
              onPress={() =>
                run(async () => {
                  await store.redeemShare(code);
                  setCode('');
                }, 'לא נמצא מבחן עם הקוד הזה')
              }
            />
            <TextInput
              style={[styles.codeInput, rtl]}
              value={code}
              onChangeText={setCode}
              placeholder="קוד שיתוף"
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              autoCorrect={false}
            />
          </View>
          {message && <Text style={[styles.message, rtl]}>{message}</Text>}
        </View>

        <View style={styles.userRow}>
          <Text style={[styles.small, rtl, { flex: 1 }]}>{user?.name}</Text>
          <Button title="התנתקות" variant="soft" onPress={signOut} />
        </View>
      </ScrollView>

      <View style={styles.sticky}>
        <Button title="+ יצירת מבחן חדש" variant="create" big onPress={() => router.push('/')} />
      </View>
    </Background>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 24, width: '100%', maxWidth: 600, alignSelf: 'center' },
  emptyCard: { padding: 18, marginBottom: 16 },
  empty: { color: colors.muted, fontSize: 15, fontFamily: font.regular, textAlign: 'center', lineHeight: 22 },
  section: { fontSize: 18, fontFamily: font.bold, color: colors.text, marginTop: 6, marginBottom: 10 },
  actions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  publicRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginTop: 10 },
  hint: { fontSize: 13, lineHeight: 19, fontFamily: font.regular, color: colors.muted, marginBottom: 10 },
  small: { fontSize: 13, fontFamily: font.regular, color: colors.muted },
  codeCard: { padding: 16, gap: 10, marginTop: 4 },
  codeTitle: { fontSize: 15, fontFamily: font.bold, color: colors.text },
  codeRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  codeInput: { flex: 1, borderWidth: 1.5, borderColor: colors.border, borderRadius: 9999, paddingHorizontal: 16, height: 46, fontSize: 16, fontFamily: font.regular, backgroundColor: '#F8FAFC', color: colors.text },
  message: { color: colors.danger, fontSize: 14, fontFamily: font.regular },
  userRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginTop: 18 },
  sticky: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, width: '100%', maxWidth: 600, alignSelf: 'center' },
});
