import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, ScrollViewInstance, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { FeedbackGift, FeedbackSheet } from '../../components/FeedbackForm';
import { AppTheme, appTheme, setAppTheme } from '../../components/colors';
import { APP_NAME, Background, Button, cardStyle, colors, fieldStyle, font, GameArt, Icon, IconName, LinkButton, rtl, ScoreBadge, ScreenHeader, SearchBox, Sheet, TestCard, pressedStyle, WHITE_THUMB } from '../../components/ui';
import { aiConsent } from '../../lib/aiConsent';
import { useAuth } from '../../lib/auth';
import { getFeedbackPrompt, setFeedbackPrompt, shouldAskFeedback } from '../../lib/feedback';
import { ltrMath } from '../../lib/bidi';
import { INSTALL_TEXT, installSteps, InstallSteps } from '../../lib/install';
import { getScores, Score, Scores, withReported } from '../../lib/scores';
import { searchTests } from '../../lib/search';
import { sendToKid } from '../../lib/sendToKid';
import { shareOffline } from '../../lib/shareOffline';
import { loadTest, store } from '../../lib/store';
import { gameMeta, Test } from '../../lib/types';
import { useLogView } from '../../lib/visits';

/** Set once the parent closes the home-screen tip. */
const INSTALL_KEY = 'ttg.installTip';
/** '1' while the parent prefers the games as a short list. */
const COMPACT_KEY = 'ttg.mineCompact';
/** '1' while the parent keeps the whole list of games closed. */
const COLLAPSED_KEY = 'ttg.mineCollapsed';
/** From this many games, a search field helps. */
const SEARCH_FROM = 4;


/** The two looks a parent can pick for the app's own screens. The games keep their worlds either way. */
const THEME_CHOICES: [AppTheme, string][] = [
  ['purple', 'סגול'],
  ['white', 'לבן'],
];
export default function Mine() {
  useLogView('mine');
  const router = useRouter();
  /** A game the parent has just created, marked on its card until they leave the screen. */
  const { new: newId } = useLocalSearchParams<{ new?: string }>();
  const { user, signOut, deleteAccount } = useAuth();
  /** Guests sign up here instead of signing out, and give feedback once they have an account. */
  const guest = !!user?.guest;
  /** The "delete my account" confirmation, its progress and any failure. */
  const [deleting, setDeleting] = useState<'ask' | 'busy' | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  /** Whether the parent agreed to send their words and photos to the AI; they can take it back here. */
  const [aiAllowed, setAiAllowed] = useState(false);
  const [aiWithdrawn, setAiWithdrawn] = useState(false);
  useFocusEffect(
    useCallback(() => {
      aiConsent.granted().then(setAiAllowed, () => setAiAllowed(false));
    }, []),
  );

  /** Closes the confirmation, unless the deletion is already under way. */
  function closeDeleting() {
    if (deleting !== 'busy') setDeleting(null);
  }

  async function confirmDeleteAccount() {
    setDeleting('busy');
    setDeleteError(null);
    try {
      await deleteAccount();
      // Signed out now: the app's layout starts a new guest, or shows the login screen.
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'המחיקה נכשלה');
      setDeleting('ask');
    }
  }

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
  const count = mine.length + shared.length;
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
        if (!guest) askOnce(m, sc).then(setAskFeedback, () => setAskFeedback(false));
      })
      .catch(() => setMessage('טעינת המשחקים נכשלה'));
  }, [guest]);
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

  /** Sends the game itself as an HTML file that plays offline, with no app needed. */
  async function sendFile(test: Test) {
    const full = await loadTest(test.id);
    if (!full) throw new Error('המשחקון לא נמצא');
    await shareOffline(full);
  }

  return (
    <Background>
      <ScreenHeader title="המשחקים שלי">
        {count > 0 && !closed && <LinkButton title={compact ? 'תצוגה מלאה' : 'רשימה'} icon={compact ? 'library' : 'list'} onPress={toggleCompact} />}
      </ScreenHeader>
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={styles.content}>
        {message && (
          <Text selectable style={[styles.message, rtl]}>
            {message}
          </Text>
        )}
        {/* Right after a first play the question comes before the games; otherwise it waits below them. */}
        {askFeedback && <FeedbackGift look="card" onDismiss={dismissFeedback} onSent={() => setAskFeedback(false)} />}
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
        {count >= SEARCH_FROM && !closed && (
          <View style={{ marginBottom: 8 }}>
            <SearchBox value={query} onChange={setQuery} />
          </View>
        )}
        {count > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: !closed }}
            accessibilityLabel={closed ? 'פתיחת רשימת המשחקים' : 'סגירת רשימת המשחקים'}
            onPress={toggleCollapsed}
            style={({ pressed }) => [styles.collapse, pressed && pressedStyle]}>
            <Text style={[styles.small, rtl]}>{count === 1 ? 'משחק אחד' : `${count} משחקים`}</Text>
            <View style={{ transform: [{ rotate: closed ? '0deg' : '90deg' }] }}>
              <Icon name="back" size={14} color={colors.muted} />
            </View>
          </Pressable>
        )}
        {!closed && (
          <>
        {!!query.trim() && shownMine.length + shownShared.length === 0 && <Text style={[styles.small, rtl, { marginBottom: 14 }]}>לא נמצאו משחקים שמתאימים לחיפוש.</Text>}
        {shownMine.map((t) =>
          !full(t) ? (
            <CompactRow key={t.id} test={t} score={scores[t.id]} onPress={() => setOpenId(t.id)} />
          ) : (
          // The tab keeps where it was scrolled to; bring a game just created into view.
          <View key={t.id} onLayout={t.id === newId ? (e) => scroll.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - 16), animated: true }) : undefined}>
            <TestCard test={t} score={scores[t.id]} isNew={t.id === newId} onReport={() => router.push(`/report/${t.id}`)} onPlay={() => router.push(`/play/${t.id}`)}>
              <View style={styles.actions}>
                <Button title="שליחה לילד" icon="share" variant="create" style={styles.sendAction} onPress={() => run(() => sendToKid(t), 'השליחה נכשלה')} />
                <Button title="לשחק כאן" variant="soft" style={styles.action} onPress={() => router.push(`/play/${t.id}`)} />
                <Pressable accessibilityRole="button" accessibilityLabel="עוד פעולות" onPress={() => setMenuId(t.id)} style={({ pressed }) => [styles.more, pressed && pressedStyle]}>
                  <Icon name="dots" size={20} color={colors.ink} />
                </Pressable>
              </View>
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

        {guest ? (
          <View style={[cardStyle, styles.guestCard]}>
            <Text style={[styles.codeTitle, rtl]}>שמרו את המשחקים שלכם</Text>
            <Text style={[styles.small, rtl]}>הרשמה בחינם שומרת את המשחקים שיצרתם ונותנת עוד 4 משחקים.</Text>
            <Button title="הרשמה בחינם" variant="create" onPress={() => router.push('/login')} />
            <LinkButton title="כבר יש לכם חשבון? כניסה" onPress={() => router.push({ pathname: '/login', params: { mode: 'login' } })} />
          </View>
        ) : (
          !askFeedback && <FeedbackGift look="card" />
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
              placeholderTextColor={colors.fieldMuted}
              autoCapitalize="characters"
              autoCorrect={false}
            />
          </View>
          {message && <Text style={[styles.message, rtl, { marginBottom: 0 }]}>{message}</Text>}
        </View>

        {Platform.OS === 'web' && (
          <View style={styles.themeRow}>
            <Text style={[styles.codeTitle, rtl, { flex: 1 }]}>מראה האפליקציה</Text>
            {THEME_CHOICES.map(([theme, label]) => (
              <Button key={theme} title={label} variant={appTheme === theme ? 'primary' : 'soft'} style={styles.themeButton} onPress={() => setAppTheme(theme)} />
            ))}
          </View>
        )}

        {!guest && (
          <>
            <View style={styles.userRow}>
              <Text style={[styles.small, rtl, { flex: 1 }]}>{user?.name}</Text>
              <Button title="התנתקות" variant="soft" onPress={signOut} />
            </View>
            <LinkButton title="חוות דעת על האפליקציה" onPress={() => setFeedbackOpen(true)} />
          </>
        )}

        <View style={styles.legal}>
          <LinkButton title="מדיניות פרטיות" onPress={() => router.push('/privacy')} />
          <LinkButton title="עזרה ויצירת קשר" onPress={() => router.push('/support')} />
        </View>
        {aiAllowed && (
          <LinkButton
            title="ביטול ההסכמה לשליחה לבינה מלאכותית"
            onPress={() => aiConsent.withdraw().then(() => (setAiAllowed(false), setAiWithdrawn(true)), () => {})}
          />
        )}
        {aiWithdrawn && !aiAllowed && <Text style={[styles.small, { textAlign: 'center' }]}>ההסכמה בוטלה. לפני המשחק הבא נבקש אותה שוב.</Text>}
        <Pressable accessibilityRole="button" onPress={() => (setDeleting('ask'), setDeleteError(null))} style={({ pressed }) => [styles.deleteLink, pressed && pressedStyle]}>
          <Text style={styles.deleteText}>{guest ? 'מחיקת המשחקים והמידע שלי' : 'מחיקת החשבון'}</Text>
        </Pressable>
      </ScrollView>

      <FeedbackSheet visible={feedbackOpen} onClose={() => setFeedbackOpen(false)} />

      <Sheet
        visible={!!deleting}
        title={guest ? 'למחוק את המידע?' : 'למחוק את החשבון?'}
        onClose={closeDeleting}
        footer={
          <View style={styles.deleteFooter}>
            <Button title={deleting === 'busy' ? 'מוחקים…' : guest ? 'כן, למחוק הכול' : 'כן, למחוק את החשבון'} variant="danger" big disabled={deleting === 'busy'} onPress={confirmDeleteAccount} />
            <Button title="ביטול" variant="soft" big disabled={deleting === 'busy'} onPress={closeDeleting} />
          </View>
        }>
        <Text style={[styles.installText, rtl]}>
          {guest
            ? 'המשחק שיצרתם, דוחות התוצאות וכל המידע שלכם יימחקו לצמיתות. אי אפשר לבטל את המחיקה.'
            : 'החשבון יימחק לצמיתות, יחד עם כל המשחקים שיצרתם, דוחות התוצאות והמשחקים שנשארו לכם במכסה, גם אם קניתם אותם. משחקים שפרסמתם במאגר הכללי יוסרו ממנו. אי אפשר לבטל את המחיקה.'}
        </Text>
        {deleteError && <Text style={[styles.message, rtl]}>{deleteError}</Text>}
      </Sheet>

      <Sheet visible={!!menuTest} title={ltrMath(menuTest?.title ?? '')} onClose={closeMenu}>
        {menuTest && (
          <>
            <MenuItem
              icon="share"
              label={`שיתוף קוד עם הורה אחר · ${menuTest.shareCode}`}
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
            {!guest && <View style={styles.menuItem}>
              <Icon name="globe" size={22} />
              <Text style={[styles.menuText, rtl, { flex: 1 }]}>פרסום במאגר הכללי</Text>
              <Switch
                accessibilityLabel="פרסום במאגר הכללי"
                trackColor={{ true: colors.yellow, false: colors.off }}
                {...WHITE_THUMB}
                value={menuTest.isPublic}
                onValueChange={(v) => run(() => store.setPublic(menuTest.id, v), 'העדכון נכשל')}
              />
            </View>}
            <MenuItem
              danger
              icon="trash"
              label={confirmDelete ? 'ללחוץ שוב למחיקה סופית' : 'מחיקת המשחק'}
              onPress={() => {
                if (!confirmDelete) return setConfirmDelete(true);
                closeMenu();
                run(() => store.deleteTest(menuTest.id), 'המחיקה נכשלה');
              }}
            />
            <Button title="סגירה" variant="soft" big onPress={closeMenu} />
          </>
        )}
      </Sheet>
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
  return (
    <Pressable accessibilityRole="button" accessibilityHint="פתיחת המשחק" onPress={onPress} style={({ pressed }) => [styles.compactRow, pressed && pressedStyle]}>
      <GameArt test={test} size={46} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.compactTitle, rtl]} numberOfLines={1}>
          {ltrMath(test.title)}
        </Text>
        <Text style={[styles.small, rtl]} numberOfLines={1}>
          {gameMeta(test)}
        </Text>
      </View>
      {score && <ScoreBadge score={score} short />}
      <Icon name="back" size={14} />
    </Pressable>
  );
}

function MenuItem({ label, icon, onPress, danger }: { label: string; icon: IconName; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.menuItem, pressed && pressedStyle]}>
      <Icon name={icon} size={22} color={danger ? colors.danger : colors.text} />
      <Text style={[styles.menuText, rtl, { flex: 1 }, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 32, width: '100%', maxWidth: 600, alignSelf: 'center' },
  emptyCard: { padding: 18, marginBottom: 16 },
  empty: { color: colors.muted, fontSize: 15, fontFamily: font.regular, textAlign: 'center', lineHeight: 22 },
  section: { fontSize: 18, fontFamily: font.bold, color: colors.text, marginTop: 6, marginBottom: 10 },
  actions: { flexDirection: 'row-reverse', gap: 8 },
  action: { flex: 1 },
  sendAction: { flex: 1.3, paddingHorizontal: 8 },
  guestCard: { padding: 16, gap: 10, marginBottom: 16 },
  more: { width: 44, height: 48, borderRadius: 14, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.field, boxShadow: `inset 0 -5px 0 ${colors.softBevel}`, alignItems: 'center', justifyContent: 'center' },
  menuItem: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, minHeight: 54, marginTop: -8, borderBottomWidth: 1, borderColor: colors.rim },
  menuText: { fontSize: 16, fontFamily: font.bold, color: colors.text },
  small: { fontSize: 14, lineHeight: 21, fontFamily: font.regular, color: colors.muted },
  codeCard: { padding: 16, gap: 10, marginTop: 4 },
  codeTitle: { fontSize: 15, fontFamily: font.bold, color: colors.text },
  codeRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  codeInput: { ...fieldStyle, flex: 1, minWidth: 0, paddingHorizontal: 14, height: 48, fontSize: 16, fontFamily: font.medium, marginBottom: 3 },
  message: { color: colors.danger, fontSize: 14, lineHeight: 21, fontFamily: font.regular, marginBottom: 10 },
  feedbackCard: { padding: 16, gap: 12, marginBottom: 16 },
  feedbackHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingLeft: 24 },
  installText: { fontSize: 15, lineHeight: 22, fontFamily: font.regular, color: colors.text },
  feedbackTitle: { fontSize: 18, fontFamily: font.bold, color: colors.text },
  feedbackClose: { position: 'absolute', top: 12, left: 12, zIndex: 1 },
  collapse: { alignSelf: 'flex-end', flexDirection: 'row-reverse', alignItems: 'center', gap: 7, minHeight: 36, marginBottom: 4 },
  compactRow: { ...cardStyle, flexDirection: 'row-reverse', alignItems: 'center', gap: 10, padding: 10, marginBottom: 12, borderRadius: 16 },
  compactTitle: { fontSize: 17, lineHeight: 25, fontFamily: font.bold, color: colors.text },
  userRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginTop: 18 },
  themeRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginTop: 18 },
  themeButton: { minWidth: 76 },
  legal: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'center', columnGap: 18, marginTop: 14 },
  deleteLink: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  deleteText: { fontSize: 15, fontFamily: font.bold, color: colors.danger },
  deleteFooter: { paddingHorizontal: 20, gap: 8 },
});
