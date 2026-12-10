import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, ScrollViewInstance, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { FeedbackForm, FeedbackGift, FeedbackSheet } from '../../components/FeedbackForm';
import { APP_NAME, Background, Button, cardStyle, colors, font, Icon, IconName, Mascot, rtl, ScreenHeader, SearchBox, TestCard, pressedStyle } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { getFeedbackPrompt, setFeedbackPrompt, shouldAskFeedback } from '../../lib/feedback';
import { ltrMath } from '../../lib/bidi';
import { INSTALL_TEXT, installSteps, InstallSteps } from '../../lib/install';
import { kidLink } from '../../lib/kidLink';
import { getScores, Score, Scores, withReported } from '../../lib/scores';
import { searchTests } from '../../lib/search';
import { shareOffline } from '../../lib/shareOffline';
import { loadTest, store } from '../../lib/store';
import { SUBJECT_LABELS, Test } from '../../lib/types';

/** Set once the parent closes the home-screen tip. */
const INSTALL_KEY = 'ttg.installTip';
/** '1' while the parent prefers the games as a short list. */
const COMPACT_KEY = 'ttg.mineCompact';
/** '1' while the parent keeps the whole list of games closed. */
const COLLAPSED_KEY = 'ttg.mineCollapsed';
/** From this many games, a search field helps. */
const SEARCH_FROM = 4;

export default function Mine() {
  const router = useRouter();
  /** A game the parent has just created, marked on its card until they leave the screen. */
  const { new: newId } = useLocalSearchParams<{ new?: string }>();
  const { user, signOut } = useAuth();
  const scroll = useRef<ScrollViewInstance>(null);
  const [mine, setMine] = useState<Test[]>([]);
  const [shared, setShared] = useState<Test[]>([]);
  const [scores, setScores] = useState<Scores>({});
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  /** The short list: one line per game, and the game tapped opens in full. */
  const [compact, setCompact] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  /** The whole list closed, leaving only its heading. */
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(COMPACT_KEY).then((v) => setCompact(v === '1'), () => {});
    AsyncStorage.getItem(COLLAPSED_KEY).then((v) => setCollapsed(v === '1'), () => {});
  }, []);
  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    AsyncStorage.setItem(COLLAPSED_KEY, next ? '1' : '0').catch(() => {});
  }
  function toggleCompact() {
    const next = !compact;
    setCompact(next);
    setOpenId(null);
    AsyncStorage.setItem(COMPACT_KEY, next ? '1' : '0').catch(() => {});
  }
  const shownMine = searchTests(mine, query);
  const shownShared = searchTests(shared, query);
  /** In the short list, a game shows in full only when tapped, or when it was just created. */
  const full = (t: Test) => !compact || t.id === openId || t.id === newId;
  /** A game just created opens the list, so the parent sees it. */
  const closed = collapsed && !newId;
  /** The game whose ⋮ menu is open, and whether its delete was pressed once already. */
  const [menuId, setMenuId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuTest = mine.find((t) => t.id === menuId);
  /** The one-time "how was it?" card, the feedback form opened from the link, and the thank-you line. */
  const [askFeedback, setAskFeedback] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  /** How to add the site to the home screen on this phone, until the parent closes it. */
  const [install, setInstall] = useState<InstallSteps | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    const steps = installSteps(navigator.userAgent, standalone);
    if (!steps) return;
    AsyncStorage.getItem(INSTALL_KEY).then((closed) => !closed && setInstall(steps), () => {});
  }, []);

  function closeInstall() {
    AsyncStorage.setItem(INSTALL_KEY, '1').catch(() => {});
    setInstall(null);
  }

  function closeMenu() {
    setMenuId(null);
    setConfirmDelete(false);
  }

  const load = useCallback(() => {
    Promise.all([store.listMine(), store.listSharedWithMe(), getScores(), store.listMyScores().catch(() => [])])
      .then(([m, s, local, reported]) => {
        const sc = withReported(local, reported);
        setMine(m);
        setShared(s);
        setScores(sc);
        askOnce(m, sc).then(setAskFeedback, () => setAskFeedback(false));
      })
      .catch(() => setMessage('טעינת המשחקים נכשלה'));
  }, []);
  useFocusEffect(load);

  function dismissFeedback() {
    setFeedbackPrompt('dismissed');
    setAskFeedback(false);
  }
  useFocusEffect(useCallback(() => () => router.setParams({ new: undefined }), [router]));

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
      message: `הכנתי משחקון לימודי: "${test.title}".\nכדי לשחק בו, פתחו את האפליקציה "${APP_NAME}" והזינו במסך "המשחקים שלי" את קוד השיתוף: ${test.shareCode}`,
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
      <ScreenHeader title="המשחקים שלי" />
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={styles.content}>
        {askFeedback && (
          <View style={[cardStyle, styles.feedbackCard]}>
            <Pressable accessibilityRole="button" accessibilityLabel="סגירה" hitSlop={8} onPress={dismissFeedback} style={({ pressed }) => [styles.feedbackClose, pressed && pressedStyle]}>
              <Icon name="close" size={18} color={colors.muted} />
            </Pressable>
            <View style={styles.feedbackHead}>
              <Mascot size={56} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.feedbackTitle, rtl]}>איך היה המשחק? נשמח לשמוע</Text>
                <Text style={[styles.giftLine, rtl]}>על חוות הדעת הראשונה מקבלים 2 משחקים במתנה</Text>
              </View>
            </View>
            <FeedbackForm onDone={() => setAskFeedback(false)} />
          </View>
        )}
        {!askFeedback && <FeedbackGift />}
        {install && !askFeedback && (
          <View style={[cardStyle, styles.feedbackCard]}>
            <Pressable accessibilityRole="button" accessibilityLabel="סגירה" hitSlop={8} onPress={closeInstall} style={({ pressed }) => [styles.feedbackClose, pressed && pressedStyle]}>
              <Icon name="close" size={18} color={colors.muted} />
            </Pressable>
            <View style={styles.feedbackHead}>
              <Icon name="share" size={28} color={colors.blue} />
              <Text style={[styles.feedbackTitle, rtl, { flex: 1 }]}>רוצים את האפליקציה במסך הבית?</Text>
            </View>
            <Text style={[styles.installText, rtl]}>{INSTALL_TEXT[install]}</Text>
          </View>
        )}
        {mine.length === 0 && (
          <View style={[cardStyle, styles.emptyCard]}>
            <Text style={styles.empty}>עדיין לא יצרתם משחקים. לחצו על &quot;משחק חדש&quot; למטה כדי ליצור את הראשון.</Text>
          </View>
        )}
        {mine.length + shared.length > 0 && (
          <View style={styles.listHead}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: !closed }}
              accessibilityLabel={closed ? 'פתיחת רשימת המשחקים' : 'סגירת רשימת המשחקים'}
              hitSlop={6}
              onPress={toggleCollapsed}
              style={({ pressed }) => [styles.collapse, pressed && pressedStyle]}>
              <View style={{ transform: [{ rotate: closed ? '0deg' : '90deg' }] }}>
                <Icon name="back" size={16} color={colors.text} />
              </View>
              <Text style={[styles.section, rtl, { marginTop: 0, marginBottom: 0 }]}>משחקים ({mine.length + shared.length})</Text>
            </Pressable>
            {!closed && (
              <Pressable accessibilityRole="button" hitSlop={6} onPress={toggleCompact} style={({ pressed }) => [styles.viewToggle, pressed && pressedStyle]}>
                <Icon name={compact ? 'library' : 'list'} size={18} color={colors.blue} />
                <Text style={styles.reportText}>{compact ? 'תצוגה מלאה' : 'רשימה מקוצרת'}</Text>
              </Pressable>
            )}
          </View>
        )}
        {!closed && (
          <>
        {mine.length + shared.length >= SEARCH_FROM && (
          <View style={{ marginBottom: 14 }}>
            <SearchBox value={query} onChange={setQuery} />
          </View>
        )}
        {!!query.trim() && shownMine.length + shownShared.length === 0 && <Text style={[styles.small, rtl, { marginBottom: 14 }]}>לא נמצאו משחקים שמתאימים לחיפוש.</Text>}
        {shownMine.map((t) =>
          !full(t) ? (
            <CompactRow key={t.id} test={t} score={scores[t.id]} onPress={() => setOpenId(t.id)} />
          ) : (
          // The tab keeps where it was scrolled to; bring a game just created into view.
          <View key={t.id} onLayout={t.id === newId ? (e) => scroll.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - 16), animated: true }) : undefined}>
            <TestCard test={t} score={scores[t.id]} isNew={t.id === newId} onPlay={() => router.push(`/play/${t.id}`)}>
              <View style={styles.actions}>
                <Button title="שליחה לילד" variant="create" style={styles.action} onPress={() => sendToKid(t)} />
                <Button title="לשחק כאן" variant="soft" style={styles.action} onPress={() => router.push(`/play/${t.id}`)} />
                <Pressable accessibilityRole="button" accessibilityLabel="עוד פעולות" onPress={() => setMenuId(t.id)} style={({ pressed }) => [styles.more, pressed && pressedStyle]}>
                  <Icon name="dots" size={20} />
                </Pressable>
              </View>
              <Pressable accessibilityRole="button" onPress={() => router.push(`/report/${t.id}`)} style={({ pressed }) => [styles.reportLink, pressed && pressedStyle]}>
                <Icon name="chart" size={18} color={colors.blue} />
                <Text style={styles.reportText}>צפייה בדוח תוצאות</Text>
              </Pressable>
            </TestCard>
          </View>
          ),
        )}

        {shownShared.length > 0 && <Text style={[styles.section, rtl]}>שותפו איתי</Text>}
        {shownShared.map((t) =>
          full(t) ? (
            <TestCard key={t.id} test={t} score={scores[t.id]} onPlay={() => router.push(`/play/${t.id}`)} />
          ) : (
            <CompactRow key={t.id} test={t} score={scores[t.id]} onPress={() => setOpenId(t.id)} />
          ),
        )}
          </>
        )}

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
                }, 'לא נמצא משחק עם הקוד הזה')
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
        <Pressable accessibilityRole="button" onPress={() => setFeedbackOpen(true)} style={({ pressed }) => [styles.feedbackLink, pressed && pressedStyle]}>
          <Text style={styles.reportText}>חוות דעת על האפליקציה</Text>
        </Pressable>
      </ScrollView>

      <FeedbackSheet visible={feedbackOpen} onClose={() => setFeedbackOpen(false)} />

      <Modal visible={!!menuTest} transparent animationType="fade" onRequestClose={closeMenu}>
        <Pressable style={styles.sheetBackdrop} onPress={closeMenu}>
          {menuTest && (
            <Pressable style={styles.sheet} onPress={() => {}}>
              <Text style={[styles.sheetTitle, rtl]} numberOfLines={1}>
                {ltrMath(menuTest.title)}
              </Text>
              <MenuItem
                icon="share"
                label={`שיתוף קוד להורה אחר (${menuTest.shareCode})`}
                onPress={() => {
                  closeMenu();
                  share(menuTest);
                }}
              />
              <MenuItem
                icon="file"
                label="שליחת קובץ"
                onPress={() => {
                  closeMenu();
                  run(() => sendFile(menuTest), 'שליחת הקובץ נכשלה');
                }}
              />
              <View style={styles.menuItem}>
                <Icon name="globe" size={22} color={colors.blue} />
                <Text style={[styles.menuText, rtl, { flex: 1 }]}>פרסום במאגר הכללי</Text>
                <Switch
                  trackColor={{ true: colors.green, false: colors.border }}
                  value={menuTest.isPublic}
                  onValueChange={(v) => run(() => store.setPublic(menuTest.id, v), 'העדכון נכשל')}
                />
              </View>
              <MenuItem
                danger
                icon="trash"
                label={confirmDelete ? 'ללחוץ שוב למחיקה סופית' : 'מחיקת משחק'}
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
    </Background>
  );
}

/** Whether to show the feedback card: once, after one of my games was played here or by the child from a link. */
async function askOnce(games: Test[], sc: Scores): Promise<boolean> {
  const prompt = await getFeedbackPrompt();
  if (prompt !== 'open' || games.length === 0) return false;
  let played = games.some((t) => sc[t.id]);
  if (!played) {
    const attempts = await Promise.all(games.slice(0, 3).map((t) => store.listAttempts(t.id).catch(() => [])));
    played = attempts.some((a) => a.length > 0);
  }
  return shouldAskFeedback(prompt, played);
}

/** One line for a game in the short list; tapping it shows the full card. */
function CompactRow({ test, score, onPress }: { test: Test; score?: Score; onPress: () => void }) {
  const meta = [SUBJECT_LABELS[test.subject] ?? SUBJECT_LABELS.other, test.grade ? `כיתה ${test.grade}` : '', score ? `ציון ${score.score}/${score.total}` : '']
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable accessibilityRole="button" accessibilityHint="פתיחת המשחק" onPress={onPress} style={({ pressed }) => [cardStyle, styles.compactRow, pressed && pressedStyle]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.compactTitle, rtl]} numberOfLines={1}>
          {ltrMath(test.title)}
        </Text>
        <Text style={[styles.small, rtl]} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      <Icon name="back" size={16} color={colors.muted} />
    </Pressable>
  );
}

function MenuItem({ label, icon, onPress, danger }: { label: string; icon: IconName; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.menuItem, pressed && pressedStyle]}>
      <Icon name={icon} size={22} color={danger ? colors.danger : colors.blue} />
      <Text style={[styles.menuText, rtl, { flex: 1 }, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingTop: 4, paddingBottom: 32, width: '100%', maxWidth: 600, alignSelf: 'center' },
  emptyCard: { padding: 18, marginBottom: 16 },
  empty: { color: colors.muted, fontSize: 15, fontFamily: font.regular, textAlign: 'center', lineHeight: 22 },
  section: { fontSize: 18, fontFamily: font.bold, color: colors.text, marginTop: 6, marginBottom: 10 },
  actions: { flexDirection: 'row-reverse', gap: 8 },
  action: { flex: 1 },
  more: { width: 46, height: 46, borderRadius: 14, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  reportLink: { flexDirection: 'row-reverse', gap: 6, paddingTop: 10, borderTopWidth: 1, borderColor: colors.bgTop, alignItems: 'center', justifyContent: 'center' },
  reportText: { fontSize: 15, fontFamily: font.bold, color: colors.blue },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(31,27,22,0.5)', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 600, alignSelf: 'center', backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 26 },
  sheetTitle: { fontSize: 18, fontFamily: font.bold, color: colors.text, marginBottom: 6 },
  menuItem: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: 1, borderColor: colors.bgTop },
  menuText: { fontSize: 16, fontFamily: font.bold, color: colors.text },
  small: { fontSize: 13, fontFamily: font.regular, color: colors.muted },
  codeCard: { padding: 16, gap: 10, marginTop: 4 },
  codeTitle: { fontSize: 15, fontFamily: font.bold, color: colors.text },
  codeRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  codeInput: { flex: 1, borderWidth: 2, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 16, height: 46, fontSize: 16, fontFamily: font.regular, backgroundColor: colors.card, color: colors.text, marginBottom: 4 },
  message: { color: colors.danger, fontSize: 14, fontFamily: font.regular },
  feedbackCard: { padding: 16, gap: 12, marginBottom: 16 },
  feedbackHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingLeft: 24 },
  installText: { fontSize: 15, lineHeight: 22, fontFamily: font.regular, color: colors.text },
  giftLine: { fontSize: 14, fontFamily: font.bold, color: colors.yellowInk },
  feedbackTitle: { fontSize: 18, fontFamily: font.bold, color: colors.text },
  feedbackClose: { position: 'absolute', top: 12, left: 12, zIndex: 1 },
  feedbackLink: { alignItems: 'center', paddingVertical: 14 },
  listHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginBottom: 12 },
  collapse: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingVertical: 6 },
  viewToggle: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, paddingVertical: 6 },
  compactRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 10 },
  compactTitle: { fontSize: 16, fontFamily: font.bold, color: colors.text },
  userRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginTop: 18 },
});
