import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { Button, colors, rtl, TestCard } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { store } from '../../lib/store';
import { Test } from '../../lib/types';

export default function Mine() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [mine, setMine] = useState<Test[]>([]);
  const [shared, setShared] = useState<Test[]>([]);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    Promise.all([store.listMine(), store.listSharedWithMe()])
      .then(([m, s]) => {
        setMine(m);
        setShared(s);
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
      message: `הכנתי משחקון לימודי: "${test.title}".\nכדי לשחק בו, פתחו את האפליקציה "לומדים במשחק" והזינו במסך "המבחנים שלי" את קוד השיתוף: ${test.shareCode}`,
    }).catch(() => setMessage(`קוד השיתוף: ${test.shareCode}`));
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.userRow}>
        <Text style={[styles.userName, rtl]}>{user?.name}</Text>
        <Button title="התנתקות" variant="soft" onPress={signOut} />
      </View>

      <Text style={[styles.section, rtl]}>קיבלתם קוד שיתוף מהורה אחר?</Text>
      <View style={styles.codeRow}>
        <TextInput
          style={[styles.codeInput, rtl]}
          value={code}
          onChangeText={setCode}
          placeholder="קוד שיתוף"
          placeholderTextColor={colors.muted}
          autoCapitalize="characters"
          autoCorrect={false}
        />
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
      </View>
      {message && <Text style={[styles.message, rtl]}>{message}</Text>}

      <Text style={[styles.section, rtl]}>מבחנים שיצרתי</Text>
      {mine.length === 0 && <Text style={[styles.empty, rtl]}>עדיין לא יצרתם משחקונים. עברו ללשונית &quot;יצירת משחקון&quot;.</Text>}
      {mine.map((t) => (
        <TestCard key={t.id} test={t} onPlay={() => router.push(`/play/${t.id}`)}>
          <View style={styles.actions}>
            <Button title="📤 שיתוף" variant="soft" onPress={() => share(t)} />
            <Button title="מחיקה" variant="danger" onPress={() => run(() => store.deleteTest(t.id), 'המחיקה נכשלה')} />
            <View style={styles.publicRow}>
              <Text style={[styles.publicLabel, rtl]}>במאגר הכללי</Text>
              <Switch
                value={t.isPublic}
                onValueChange={(v) => run(() => store.setPublic(t.id, v), 'העדכון נכשל')}
              />
            </View>
          </View>
          <Text style={[styles.shareCode, rtl]}>קוד שיתוף: {t.shareCode}</Text>
        </TestCard>
      ))}

      <Text style={[styles.section, rtl]}>שותפו איתי</Text>
      {shared.length === 0 && <Text style={[styles.empty, rtl]}>אין עדיין מבחנים ששותפו איתכם.</Text>}
      {shared.map((t) => (
        <TestCard key={t.id} test={t} onPlay={() => router.push(`/play/${t.id}`)} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 14, paddingBottom: 40 },
  userRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  userName: { fontSize: 16, fontWeight: '600', color: colors.text },
  section: { fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 20, marginBottom: 10 },
  codeRow: { flexDirection: 'row', gap: 8 },
  codeInput: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12, height: 44, fontSize: 16, backgroundColor: colors.card, color: colors.text },
  message: { color: colors.danger, marginTop: 8, fontSize: 14 },
  empty: { color: colors.muted, fontSize: 15 },
  actions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  publicRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginRight: 'auto' },
  publicLabel: { fontSize: 14, color: colors.muted },
  shareCode: { fontSize: 13, color: colors.muted, marginTop: 8 },
});
