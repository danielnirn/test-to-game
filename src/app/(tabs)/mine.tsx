import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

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
  /** The game whose ⋮ menu is open, and whether its delete was pressed once already. */
  const [menuId, setMenuId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuTest = mine.find((t) => t.id === menuId);

  function closeMenu() {
    setMenuId(null);
    setConfirmDelete(false);
  }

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
          <TestCard key={t.id} test={t} score={scores[t.id]} onPlay={() => router.push(`/play/${t.id}`)} onMenu={() => setMenuId(t.id)}>
            <View style={styles.actions}>
              <Button title="▶ לשחק כאן" variant="go" style={styles.action} onPress={() => router.push(`/play/${t.id}`)} />
              <Button title="🧒 שליחה לילד" variant="primary" style={styles.action} onPress={() => sendToKid(t)} />
            </View>
            <Pressable accessibilityRole="button" onPress={() => router.push(`/report/${t.id}`)} style={styles.reportLink}>
              <Text style={styles.reportText}>📊 צפייה בדוח תוצאות</Text>
            </Pressable>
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

      <Modal visible={!!menuTest} transparent animationType="fade" onRequestClose={closeMenu}>
        <Pressable style={styles.sheetBackdrop} onPress={closeMenu}>
          {menuTest && (
            <Pressable style={styles.sheet} onPress={() => {}}>
              <Text style={[styles.sheetTitle, rtl]} numberOfLines={1}>
                {menuTest.title}
              </Text>
              <MenuItem
                label={`📤 שיתוף קוד להורה אחר (${menuTest.shareCode})`}
                onPress={() => {
                  closeMenu();
                  share(menuTest);
                }}
              />
              <MenuItem
                label="📎 שליחת קובץ"
                onPress={() => {
                  closeMenu();
                  run(() => sendFile(menuTest), 'שליחת הקובץ נכשלה');
                }}
              />
              <View style={styles.menuItem}>
                <Text style={[styles.menuText, rtl, { flex: 1 }]}>🌍 פרסום במאגר הכללי</Text>
                <Switch
                  trackColor={{ true: colors.green, false: colors.border }}
                  value={menuTest.isPublic}
                  onValueChange={(v) => run(() => store.setPublic(menuTest.id, v), 'העדכון נכשל')}
                />
              </View>
              <MenuItem
                danger
                label={confirmDelete ? 'ללחוץ שוב למחיקה סופית' : '🗑 מחיקת מבחן'}
                onPress={() => {
                  if (!confirmDelete) return setConfirmDelete(true);
                  closeMenu();
                  run(() => store.deleteTest(menuTest.id), 'המחיקה נכשלה');
                }}
              />
              <Button title="סגירה" variant="soft" big style={{ marginTop: 8 }} onPress={closeMenu} />
            </Pressable>
          )}
        </Pressable>
      </Modal>

      <View style={styles.sticky}>
        <Button title="+ יצירת מבחן חדש" variant="create" big onPress={() => router.push('/')} />
      </View>
    </Background>
  );
}

function MenuItem({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.menuItem, pressed && { opacity: 0.6 }]}>
      <Text style={[styles.menuText, rtl, { flex: 1 }, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 24, width: '100%', maxWidth: 600, alignSelf: 'center' },
  emptyCard: { padding: 18, marginBottom: 16 },
  empty: { color: colors.muted, fontSize: 15, fontFamily: font.regular, textAlign: 'center', lineHeight: 22 },
  section: { fontSize: 18, fontFamily: font.bold, color: colors.text, marginTop: 6, marginBottom: 10 },
  actions: { flexDirection: 'row-reverse', gap: 12 },
  action: { flex: 1 },
  reportLink: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderColor: '#E8EDF3', alignItems: 'center' },
  reportText: { fontSize: 14, fontFamily: font.medium, color: colors.blue },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(30,58,95,0.55)', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 600, alignSelf: 'center', backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 26 },
  sheetTitle: { fontSize: 18, fontFamily: font.bold, color: colors.text, marginBottom: 6 },
  menuItem: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, minHeight: 52, borderBottomWidth: 1, borderColor: '#E8EDF3' },
  menuText: { fontSize: 16, fontFamily: font.medium, color: colors.text },
  small: { fontSize: 13, fontFamily: font.regular, color: colors.muted },
  codeCard: { padding: 16, gap: 10, marginTop: 4 },
  codeTitle: { fontSize: 15, fontFamily: font.bold, color: colors.text },
  codeRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  codeInput: { flex: 1, borderWidth: 1.5, borderColor: colors.border, borderRadius: 9999, paddingHorizontal: 16, height: 46, fontSize: 16, fontFamily: font.regular, backgroundColor: '#F8FAFC', color: colors.text },
  message: { color: colors.danger, fontSize: 14, fontFamily: font.regular },
  userRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginTop: 18 },
  sticky: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, width: '100%', maxWidth: 600, alignSelf: 'center' },
});
