import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AiConsentSheet } from '../../components/AiConsentSheet';
import { FeedbackGift, useFirstFeedback } from '../../components/FeedbackForm';
import { aiConsent } from '../../lib/aiConsent';
import { useAuth } from '../../lib/auth';
import { Background, Button, cardStyle, chunky, colors, edge, fieldStyle, font, GameFeature, Hero, Icon, IconButton, LinkButton, Mascot, Pose, rtl, ScreenHeader, pressedStyle, WHITE_THUMB } from '../../components/ui';
import { worldArt, worldName, worldTint } from '../../components/worlds';
import { useKeyboardOpen } from '../../lib/useKeyboardOpen';
import { ltrMath } from '../../lib/bidi';
import { findSimilar } from '../../lib/similar';
import { firstRequest } from '../../lib/request';
import { sendToKid } from '../../lib/sendToKid';
import { listLibraryWithBuiltins, store } from '../../lib/store';
import { ChatImage, ChatMessage, CONFIRM_TEXT, ConnectionError, GAME_STYLES, GAME_THEMES, gameMeta, GamePreview, GuestLimitError, Quota, QuotaError, Test } from '../../lib/types';
import { useLogView } from '../../lib/visits';

interface Bubble extends ChatMessage {
  /** Proposed questions, waiting for the parent's approval. */
  preview?: GamePreview;
  /** Set on the assistant bubble that announces a finished game. */
  test?: Test;
  /**
   * Library games like the one asked for, offered before building a new one. Shown in the chat
   * only: never sent to the assistant. `answered` once the parent chose to create anyway.
   */
  similar?: { games: Test[]; answered?: boolean };
}

const LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];

/** Ready requests for a parent with no worksheet at hand: one tap fills the input. */
const EXAMPLES = [
  'לוח הכפל',
  'הבנת הנקרא',
  'צבעים באנגלית',
];

/** The preview as plain text, so the assistant sees in later turns what it proposed. */
function previewAsText(reply: string | undefined, preview: GamePreview): string {
  const lines = preview.questions.map((q, i) => `${i + 1}. ${q.q} (${q.options.join(' / ')})`);
  return [reply, `הצעה למשחק "${preview.title}":`, ...lines].filter(Boolean).join('\n');
}

export default function Create() {
  useLogView('new');
  const router = useRouter();
  /** A guest gets more games by signing up (free), not by buying. */
  const { user, demoMode } = useAuth();
  const guest = !!user?.guest;
  const moreGames = () => router.push(guest ? '/login' : '/shop');
  /** A guest ran out of chat turns: signing up lets them go on. */
  const [signUpToGoOn, setSignUpToGoOn] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  /** While typing, only the writing box and the grade stay, so both fit above the keyboard. */
  const typing = useKeyboardOpen();
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [text, setText] = useState('');
  const [attached, setAttached] = useState<ChatImage[]>([]);
  const [busy, setBusy] = useState<'chat' | 'game' | 'check' | null>(null);
  /** The request that failed, kept so the parent can send it again. */
  const [failed, setFailed] = useState<{ next: Bubble[]; confirm: boolean } | null>(null);
  /** The parent's games as they were before the game being built now; a new one is that game. */
  const knownIds = useRef<Set<string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [style, setStyle] = useState(GAME_STYLES[0].id);
  const [theme, setTheme] = useState(GAME_THEMES[0].id);
  /** The second step of approving a game: choosing how it looks. */
  const [choosing, setChoosing] = useState(false);
  /** The child's grade, picked before the first message and added to it for the assistant. */
  const [grade, setGrade] = useState<string | null>(null);
  /** A vowelized game (with niqqud), for children who are still learning to read; picked like the grade. */
  const [vowels, setVowels] = useState(false);

  const refreshQuota = useCallback(() => {
    store.quota().then(setQuota).catch(() => setQuota(null));
  }, []);
  useFocusEffect(refreshQuota);

  /**
   * Permission to send the parent's words and photos to the AI, asked before the first request (App Store
   * guideline 5.1.2(i)). Demo mode sends nothing anywhere, so it never asks. `waiting` is what the parent
   * wanted to do when we asked, done once they agree.
   */
  const [consented, setConsented] = useState(false);
  const [waiting, setWaiting] = useState<(() => void) | null>(null);
  useFocusEffect(
    useCallback(() => {
      aiConsent.granted().then(setConsented, () => setConsented(false));
    }, []),
  );
  /** Every request to the AI goes through here: nothing is sent before the parent agrees. */
  function withConsent(action: () => void) {
    if (demoMode || consented) action();
    else setWaiting(() => action);
  }
  function agreeToAi() {
    setWaiting(null);
    setConsented(true);
    aiConsent.grant().catch(() => {});
    waiting?.();
  }

  const remaining = quota ? Math.max(0, quota.limit - quota.used) : null;
  const outOfQuota = remaining === 0;
  const last = bubbles[bubbles.length - 1];
  /** The game just built: its own screen takes the chat's place. */
  const ready = !busy ? last?.test : undefined;
  const canConfirm = !busy && last?.role === 'assistant' && !!last.preview;

  async function pick(fromCamera: boolean) {
    setError(null);
    if (fromCamera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return setError('אין הרשאה למצלמה');
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.5 };
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled) return;
    const picked = result.assets
      .filter((a) => a.base64)
      .map<ChatImage>((a) => ({
        base64: a.base64!,
        mediaType: a.mimeType === 'image/png' ? 'image/png' : a.mimeType === 'image/webp' ? 'image/webp' : 'image/jpeg',
      }));
    setAttached((prev) => [...prev, ...picked].slice(0, 4));
  }

  /** The game the server built although its answer never reached us, if there is one. */
  async function builtAnyway(): Promise<Test | undefined> {
    const known = knownIds.current;
    if (!known) return undefined;
    return (await store.listMine()).find((t) => !known.has(t.id));
  }

  function showReady(next: Bubble[], test: Test) {
    knownIds.current = null;
    setBubbles([...next, { role: 'assistant', text: `המשחקון "${test.title}" מוכן.`, test }]);
  }

  /** Sends the conversation so far. With `confirm`, asks for the game itself to be built. */
  async function ask(next: Bubble[], confirm: boolean) {
    setBubbles(next);
    setBusy(confirm ? 'game' : 'chat');
    setError(null);
    setFailed(null);
    // Keeps the phone's screen on while waiting: a sleeping phone drops the answer.
    const wakeLock = Platform.OS === 'web' ? (navigator as { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock : undefined;
    const lock = await wakeLock?.request('screen').catch(() => null);
    try {
      if (!confirm) {
        knownIds.current = null;
      } else if (knownIds.current) {
        // Trying again after a lost answer: the game may already exist, so do not build a second one.
        const test = await builtAnyway();
        if (test) return showReady(next, test);
      } else {
        knownIds.current = new Set((await store.listMine()).map((t) => t.id));
      }
      const history: ChatMessage[] = next.filter((b) => !b.similar).map(({ role, text: t, images: i }) => ({ role, text: t, images: i }));
      const result = await store.generate(history, confirm, confirm ? { style, theme } : undefined);
      if (result.test) {
        showReady(next, result.test);
      } else if (result.preview) {
        setBubbles([...next, { role: 'assistant', text: previewAsText(result.reply, result.preview), preview: result.preview }]);
      } else {
        setBubbles([...next, { role: 'assistant', text: result.reply ?? 'לא הצלחתי להבין, נסו לנסח שוב.' }]);
      }
    } catch (e) {
      if (confirm && e instanceof ConnectionError) {
        // The server may still be building the game, or have finished it: look for it for a minute.
        setBusy('check');
        for (let i = 0; i < 12; i++) {
          const test = await builtAnyway().catch(() => undefined);
          if (test) return showReady(next, test);
          await new Promise((resolve) => setTimeout(resolve, 5000));
        }
      }
      setError(e instanceof Error ? e.message : 'משהו השתבש, נסו שוב');
      if (e instanceof GuestLimitError) setSignUpToGoOn(true);
      if (!(e instanceof QuotaError)) setFailed({ next, confirm });
    } finally {
      lock?.release().catch(() => {});
      setBusy(null);
      refreshQuota();
    }
  }

  /** Sends what the parent typed. */
  function send() {
    if (busy || (!text.trim() && attached.length === 0)) return;
    const request = bubbles.length === 0 ? firstRequest(text, grade, vowels) : text.trim();
    const mine: Bubble = { role: 'user', text: request, images: attached.length ? attached : undefined };
    setText('');
    setAttached([]);
    const next = [...answerSimilar(bubbles), mine];
    if (bubbles.length > 0 || !mine.text) return ask(next, false);
    // Before a new game is built, offer a library game that already covers the request.
    setBusy('chat');
    setBubbles(next);
    withTimeout(listLibraryWithBuiltins(), 4000)
      .then((games) => findSimilar(mine.text, games))
      .catch(() => [])
      .then((games) => {
        if (games.length === 0) return ask(next, false);
        setBusy(null);
        setBubbles([...next, { role: 'assistant', text: '', similar: { games } }]);
      });
  }

  /** The parent prefers a new game over the similar ones: carry on with the request. */
  function createAnyway() {
    ask(answerSimilar(bubbles), false);
  }

  function restart() {
    setBubbles([]);
    setError(null);
    setFailed(null);
  }

  function playLibrary(game: Test) {
    void store.logLibraryPlay(game.id, 'suggested');
    router.push(`/play/${game.id}`);
  }

  return (
    <Background>
      <ScreenHeader title="משחק חדש">
        {remaining !== null && (
          // Reads as a button to buy more, not only as a count.
          <Pressable accessibilityRole="button" accessibilityLabel={`נשארו ${remaining} משחקים. ${guest ? 'להרשמה' : 'לקנות עוד'}`} onPress={moreGames} style={({ pressed }) => [styles.quotaPill, pressed && pressedStyle]}>
            <Icon name="file" size={20} color={colors.ink} />
            <Text style={styles.quota} numberOfLines={1}>נשארו {remaining}</Text>
            <Icon name="plus" size={16} color={colors.ink} />
          </Pressable>
        )}
      </ScreenHeader>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {bubbles.length > 0 && (
          <View style={styles.topBar}>
            {ready ? (
              <View />
            ) : (
              <View style={styles.step}>
                <Text style={styles.stepText}>{last?.preview ? 'בדיקת השאלות' : 'בחירת נושא'}</Text>
              </View>
            )}
            <LinkButton title={ready ? 'משחק נוסף' : 'שיחה חדשה'} icon="refresh" onPress={restart} />
          </View>
        )}

        <ScrollView
          // A fresh list for the finished game, so it opens at its top.
          key={ready ? 'ready' : 'chat'}
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={styles.messages}
          // The keyboard shortens the chat: keep its last message, usually a question, in view.
          onLayout={() => { if (typing && bubbles.length && !ready) scroll.current?.scrollToEnd({ animated: true }); }}
          keyboardShouldPersistTaps="handled" onContentSizeChange={() => { if (bubbles.length && !ready) scroll.current?.scrollToEnd({ animated: true }); }}>
          {bubbles.length === 0 && !outOfQuota && (
            <View style={styles.examples}>
            {!typing && remaining !== null && remaining > 0 && remaining <= 2 && (
              <Pressable accessibilityRole="button" onPress={moreGames} style={({ pressed }) => [styles.low, pressed && pressedStyle]}>
                <Text style={[styles.lowText, rtl]}>
                  {remaining === 1 ? 'נשאר לכם משחק אחד' : `נשארו לכם ${remaining} משחקים`} · <Text style={styles.lowLink}>{guest ? 'הרשמה לעוד 4 בחינם' : 'לקבלת עוד'}</Text>
                </Text>
              </Pressable>
            )}

              {!typing && <Hero image="writing" size={150} />}
              {!typing && <Text style={[styles.prompt, chunky()]}>מה נתרגל היום?</Text>}
              {!typing && <Text style={[styles.pitch, rtl]}>כותבים מה הילד לומד, ומקבלים משחק תוך דקה.</Text>}
              {!typing && <LinkButton title="לראות משחק לדוגמה" icon="play" onPress={() => router.push('/play/builtin-math')} />}
              <View style={styles.paper}>
                <TextInput style={[styles.topic, rtl, NO_OUTLINE]} value={text} onChangeText={setText}
                  accessibilityLabel="נושא המשחק" placeholder="למשל, חיבור וחיסור עד 20" placeholderTextColor={colors.fieldMuted} multiline editable={!busy} />
                <View style={styles.photoRow}>
                  <Pressable onPress={() => pick(Platform.OS !== 'web')} disabled={!!busy} accessibilityRole="button" style={({ pressed }) => [styles.photo, pressed && pressedStyle]}>
                    <Icon name="camera" color={colors.purpleDark} />
                    <Text style={styles.photoText}>{Platform.OS === 'web' ? 'העלאת דף עבודה' : 'צילום דף עבודה'}</Text>
                  </Pressable>
                  {Platform.OS !== 'web' && (
                    <Pressable accessibilityRole="button" accessibilityLabel="צירוף תמונה" onPress={() => pick(false)} disabled={!!busy} style={({ pressed }) => [styles.clip, pressed && pressedStyle]}>
                      <Icon name="clip" color={colors.purpleDark} />
                    </Pressable>
                  )}
                </View>
              </View>
              {!typing && <Text style={[styles.gradeLabel, rtl]}>רעיונות</Text>}
              {!typing && <View style={styles.exampleRow}>
                {EXAMPLES.map((ex) => (
                  <Pressable
                    key={ex}
                    accessibilityRole="button"
                    onPress={() => setText(ex)}
                    disabled={!!busy}
                    style={({ pressed }) => [styles.example, pressed && pressedStyle]}>
                    <Text style={styles.exampleText}>{ex}</Text>
                  </Pressable>
                ))}
              </View>}
              <View style={styles.gradeHead}>
                <Text style={[styles.gradeLabel, rtl]}>כיתה</Text>
                <View style={styles.vowels}>
                  <Text style={[styles.vowelLabel, rtl]}>עם ניקוד</Text>
                  <Switch accessibilityLabel="משחק מנוקד" trackColor={{ true: colors.blue, false: colors.off }} {...WHITE_THUMB} value={vowels} onValueChange={setVowels} />
                </View>
              </View>
              <View style={styles.grades}>
                {LETTERS.map((g) => (
                  <Pressable
                    key={g}
                    accessibilityRole="button"
                    accessibilityLabel={`כיתה ${g}`}
                    accessibilityState={{ selected: grade === g }}
                    onPress={() => setGrade(grade === g ? null : g)}
                    style={({ pressed }) => [[styles.grade, grade === g && styles.gradeOn], pressed && pressedStyle]}>
                    <Text style={[styles.gradeText, grade === g && { color: colors.ink, fontFamily: font.extraBold }]}>{g}׳</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {ready ? <Ready test={ready} /> : bubbles.map((b, i) =>
            b.role === 'user' ? (
              <View key={i} style={[styles.bubble, styles.user]}>
                {b.images && (
                  <View style={styles.thumbRow}>
                    {b.images.map((img, j) => (
                      <Image key={j} source={{ uri: `data:${img.mediaType};base64,${img.base64}` }} style={styles.thumb} />
                    ))}
                  </View>
                )}
                {!!b.text && <Text style={[styles.bubbleText, styles.userText, rtl]}>{ltrMath(b.text)}</Text>}
              </View>
            ) : (
              <View key={i} style={{ gap: 10 }}>
                <Says pose={b.preview ? 'writing' : 'mascot'}>
                  {b.similar
                    ? 'מצאתי משחק מתאים במאגר. אפשר לשחק בו בלי להשתמש במכסה.'
                    : b.preview
                      ? `הכנתי ${b.preview.questions.length} שאלות. אפשר לשנות אותן לפני שבוחרים עולם.`
                      : ltrMath(b.text)}
                </Says>
                {b.similar && (
                  <>
                    <GameFeature test={b.similar.games[0]} meta={[gameMeta(b.similar.games[0]), b.similar.games[0].theme !== 'surprise' && worldName(b.similar.games[0].theme)].filter(Boolean).join(' · ')} />
                    <Button title="למשחק המוכן" icon="play" variant="create" big onPress={() => playLibrary(b.similar!.games[0])} />
                    {b.similar.games.slice(1).map((g) => (
                      <Pressable key={g.id} accessibilityRole="button" onPress={() => playLibrary(g)} style={({ pressed }) => [styles.similar, pressed && pressedStyle]}>
                        <Icon name="play" size={18} color={colors.blue} />
                        <Text style={[styles.similarText, rtl]}>{ltrMath(g.title)}</Text>
                      </Pressable>
                    ))}
                    {!b.similar.answered && <Button title="להכנת משחק חדש בכל זאת" variant="soft" big disabled={!!busy} onPress={() => withConsent(createAnyway)} />}
                  </>
                )}
                {b.preview && (
                  <QuestionList preview={b.preview} />
                )}
              </View>
            ),
          )}

          {busy && (
            <Says pose="writing" waiting>
              {busy === 'game'
                ? 'בונה את המשחק במיוחד בשבילכם... קצת סבלנות'
                : busy === 'check'
                  ? 'החיבור נקטע. בודק אם המשחק כבר מוכן...'
                  : 'חושב על השאלות...'}
            </Says>
          )}
          {error && <Text style={[styles.error, rtl]}>{error}</Text>}
          {signUpToGoOn && guest && !!error && <Button title="הרשמה בחינם" variant="create" onPress={() => router.push('/login')} />}
          {failed && !busy && <Button title="נסו שוב" icon="refresh" variant="primary" onPress={() => withConsent(() => ask(failed.next, failed.confirm))} />}
          {outOfQuota && !ready && !busy && <OutOfGames limit={quota!.limit} onGift={refreshQuota} guest={guest} />}
        </ScrollView>

        {attached.length > 0 && (
          <View style={[styles.thumbRow, styles.pending]}>
            {attached.map((img, j) => (
              <Pressable key={j} accessibilityRole="button" accessibilityLabel="הסרת התמונה" onPress={() => setAttached((prev) => prev.filter((_, k) => k !== j))} style={({ pressed }) => pressed && pressedStyle}>
                <Image source={{ uri: `data:${img.mediaType};base64,${img.base64}` }} style={styles.thumb} />
                <Text style={styles.remove}>✕</Text>
              </Pressable>
            ))}
          </View>
        )}

        {ready || outOfQuota ? null : bubbles.length === 0 ? (
          <View style={styles.bottom}>
            <Button title="להכנת השאלות" icon="send" variant="create" big onPress={() => withConsent(send)} disabled={!!busy || (!text.trim() && !attached.length)} />
          </View>
        ) : (
          <View style={styles.bottom}>
            {canConfirm && (
              <Button title="אישור ובחירת עולם" variant="create" big onPress={() => setChoosing(true)} />
            )}
            <View style={styles.inputRow}>
              <Pressable accessibilityRole="button" accessibilityLabel="שליחה" onPress={() => (text.trim() || attached.length) && withConsent(send)} disabled={!!busy} style={({ pressed }) => [[styles.send, edge(colors.blueDark), busy && { opacity: 0.5 }], pressed && pressedStyle]}>
                <Icon name="send" size={24} color={colors.ink} />
              </Pressable>
              <View style={styles.inputPill}>
                <TextInput
                  style={[styles.input, rtl, NO_OUTLINE]}
                  value={text}
                  onChangeText={setText}
                  placeholder={canConfirm ? 'כתבו כאן לשינויים' : 'כתבו כאן לחכמון'}
                  placeholderTextColor={colors.fieldMuted}
                  multiline
                  rows={1}
                  editable={!busy}
                />
              </View>
              {Platform.OS !== 'web' && (
                <Pressable accessibilityRole="button" accessibilityLabel="צילום" onPress={() => pick(true)} disabled={!!busy} style={({ pressed }) => [styles.iconBtn, pressed && pressedStyle]}>
                  <Icon name="camera" />
                </Pressable>
              )}
              <Pressable accessibilityRole="button" accessibilityLabel="צירוף תמונה" onPress={() => pick(false)} disabled={!!busy} style={({ pressed }) => [styles.iconBtn, pressed && pressedStyle]}>
                <Icon name="clip" />
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>

      <AiConsentSheet visible={!!waiting} onAgree={agreeToAi} onDecline={() => setWaiting(null)} />

      <Modal visible={choosing} animationType="slide" onRequestClose={() => setChoosing(false)}>
        <Background>
          <ScreenHeader title="באיזה עולם משחקים?" back={<IconButton icon="back" label="חזרה לשאלות" onPress={() => setChoosing(false)} />} />
          <ScrollView contentContainerStyle={styles.choose}>
            <View style={styles.worlds}>
              {GAME_THEMES.map((o) => {
                const on = theme === o.id;
                return (
                  <Pressable
                    key={o.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={worldName(o.id)}
                    onPress={() => setTheme(o.id)}
                    style={({ pressed }) => [styles.world, { backgroundColor: worldTint(o.id) }, on && styles.worldOn, pressed && pressedStyle]}>
                    <Image source={worldArt(o.id)} style={styles.worldIllustration} resizeMode="contain" />
                    <View style={styles.worldName}>
                      <Text style={styles.worldNameText}>{worldName(o.id)}</Text>
                    </View>
                    {on && (
                      <View style={styles.worldCheck}>
                        <Icon name="check" size={14} color="#fff" />
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.chooseTitle, rtl]}>איך משחקים?</Text>
            {GAME_STYLES.map((o) => {
              const info = STYLE_INFO[o.id] ?? STYLE_INFO.adventure;
              const on = style === o.id;
              return (
                <Pressable
                  key={o.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => setStyle(o.id)}
                  style={({ pressed }) => [styles.way, on && styles.wayOn, pressed && pressedStyle]}>
                  <Icon name={info.icon} size={24} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.wayTitle, rtl]}>{info.title}</Text>
                    <Text style={[styles.waySub, rtl]}>{info.sub}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.chooseBottom}>
            <Button
              title="יצירת המשחק"
              variant="create"
              big
              onPress={() => {
                setChoosing(false);
                withConsent(() => ask([...bubbles, { role: 'user', text: CONFIRM_TEXT }], true));
              }}
            />
          </View>
        </Background>
      </Modal>
    </Background>
  );
}

/** A line from Chachmon, next to his picture. */
function Says({ pose, waiting, children }: { pose: Pose; waiting?: boolean; children: string }) {
  return (
    <View style={styles.assistantRow}>
      <Mascot size={64} pose={pose} />
      <Text style={[styles.says, rtl]}>{children}</Text>
      {waiting && <ActivityIndicator color={colors.blue} />}
    </View>
  );
}

/** The game was built: send it to the child, play it here, or find it later in "my games". */
function Ready({ test }: { test: Test }) {
  const router = useRouter();
  const { user, signIn } = useAuth();
  const [link, setLink] = useState<string | null>(null);
  const [signUpError, setSignUpError] = useState<string | null>(null);
  const way = STYLE_INFO[test.style ?? '']?.title;
  return (
    <View style={{ gap: 14 }}>
      <Hero image="winning" size={128} />
      <View style={{ gap: 4 }}>
        <Text style={[styles.title, chunky()]}>המשחק מוכן!</Text>
        <Text style={styles.sub}>המשחק פרטי ונשמר במשחקים שלי.</Text>
      </View>
      <GameFeature test={test} meta={[test.theme !== 'surprise' && worldName(test.theme), way].filter(Boolean).join(' · ')} />
      <Button title="שליחה לילד" icon="share" variant="create" big onPress={() => sendToKid(test).catch((e: Error) => setLink(e.message))} />
      {link && <Text selectable style={styles.sub}>{link}</Text>}
      <Button title="לשחק כאן" icon="play" variant="soft" big onPress={() => router.push(`/play/${test.id}`)} />
      {user?.guest && (
        // The happiest moment for a guest, and the honest one: without an account the game lives in this browser only.
        <View style={[cardStyle, styles.moreCard]}>
          <Text style={[styles.gradeLabel, rtl]}>שמרו את המשחק</Text>
          <Text style={[styles.sub, rtl]}>המשחק שמור רק בדפדפן הזה. הירשמו בחינם כדי לשמור אותו ולקבל עוד 4 משחקים.</Text>
          <Button title="הרשמה עם Google" icon="google" variant="primary" onPress={() => signIn().catch(() => setSignUpError('ההרשמה נכשלה, נסו שוב'))} />
          <Text style={styles.linkNote}>אם כבר יש חשבון עם ה-Google שלכם, תיכנסו אליו והמשחק שיצרתם לא יעבור.</Text>
          <LinkButton title="הרשמה עם מייל" onPress={() => router.push('/login')} />
          <LinkButton title="כבר יש לכם חשבון? כניסה" onPress={() => router.push({ pathname: '/login', params: { mode: 'login' } })} />
          {signUpError && <Text style={[styles.error, rtl]}>{signUpError}</Text>}
        </View>
      )}
      <LinkButton title="למשחקים שלי" onPress={() => router.navigate({ pathname: '/mine', params: { new: test.id } })} />
    </View>
  );
}

/** No games left to create: what is still free comes first, then how to get more. */
function OutOfGames({ limit, onGift, guest }: { limit: number; onGift: () => void; guest: boolean }) {
  const router = useRouter();
  const gift = useFirstFeedback();
  if (guest) {
    return (
      <View style={{ gap: 14 }}>
        <Hero image="tickets" size={136} />
        <View style={{ gap: 4 }}>
          <Text style={[styles.title, chunky()]}>רוצים עוד משחקים?</Text>
          <Text style={styles.sub}>הרשמה בחינם שומרת את המשחק שיצרתם ונותנת עוד 4 משחקים.</Text>
        </View>
        <Button title="הרשמה בחינם" variant="create" big onPress={() => router.push('/login')} />
        <LinkButton title="כבר יש לכם חשבון? כניסה" onPress={() => router.push({ pathname: '/login', params: { mode: 'login' } })} />
        <Button title="למאגר המוכן" icon="library" variant="soft" big onPress={() => router.navigate('/library')} />
      </View>
    );
  }
  return (
    <View style={{ gap: 14 }}>
      <Hero image="tickets" size={136} />
      <View style={{ gap: 4 }}>
        <Text style={[styles.title, chunky()]}>ניצלתם את כל {limit} המשחקים</Text>
        <Text style={styles.sub}>אפשר להמשיך לשחק במשחקים שיצרתם ולבחור משחקים מהמאגר ללא תשלום.</Text>
      </View>
      <Button title="למאגר המוכן" icon="library" variant="create" big onPress={() => router.navigate('/library')} />
      <Button title="למשחקים שלי" icon="starSolid" variant="soft" big onPress={() => router.navigate('/mine')} />
      <View style={[cardStyle, styles.moreCard]}>
        <Text style={[styles.gradeLabel, rtl]}>צריכים עוד משחקים?</Text>
        <Text style={[styles.sub, rtl]}>{gift ? 'אפשר לקנות חבילה או לקבל שני משחקים על המשוב הראשון.' : 'אפשר לקנות חבילה ולהמשיך ליצור.'}</Text>
        <View style={styles.moreRow}>
          <LinkButton title="לחבילות" onPress={() => router.push('/shop')} />
          <FeedbackGift look="link" onSent={onGift} />
        </View>
      </View>
    </View>
  );
}

/** Hides the "create anyway" button once the parent moved on. */
function answerSimilar(bubbles: Bubble[]): Bubble[] {
  return bubbles.map((b) => (b.similar ? { ...b, similar: { ...b.similar, answered: true } } : b));
}

/** The promise's result, or a failure once `ms` passed: a slow library never holds up the chat. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([promise, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
}

/** The proposed questions, one line each; the full text and the answers to choose from on request. */
function QuestionList({ preview }: { preview: GamePreview }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={[cardStyle, styles.preview]}>
      <Text style={[styles.previewTitle, rtl]}>השאלות שלכם</Text>
      {preview.questions.map((q, qi) => (
        <View key={qi} style={styles.question}>
          <Text style={[styles.questionText, rtl]} numberOfLines={open ? undefined : 1}>
            {ltrMath(q.q)}
          </Text>
          {open &&
            q.options.map((o, oi) => (
              <Text key={oi} style={[styles.option, rtl]}>
                {LETTERS[oi] ?? oi + 1}׳ {ltrMath(o)}
              </Text>
            ))}
        </View>
      ))}
      <Pressable accessibilityRole="button" onPress={() => setOpen(!open)} style={({ pressed }) => [styles.more, pressed && pressedStyle]}>
        <Text style={styles.moreText}>{open ? 'הסתרת התשובות ▴' : 'הצגת התשובות לבחירה ▾'}</Text>
      </Pressable>
    </View>
  );
}

// The browser's focus ring; the pill already frames the input.
const NO_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;
const WIDE = { width: '100%', maxWidth: 600, alignSelf: 'center' } as const;

const STYLE_INFO: Record<string, { title: string; sub: string; icon: 'map' | 'list' }> = {
  adventure: { title: 'מסע במפה', sub: 'שלבים, כוכבים ופרסים בדרך', icon: 'map' },
  quiz: { title: 'שאלון אמריקאי', sub: 'שאלה אחרי שאלה, בקצב שלכם', icon: 'list' },
};

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, ...WIDE },
  step: { backgroundColor: colors.tag, borderRadius: 11, borderWidth: 3, borderColor: colors.ink, paddingHorizontal: 10, paddingVertical: 3 },
  stepText: { fontFamily: font.extraBold, fontSize: 14, color: colors.tagText },
  title: { fontSize: 28, lineHeight: 37, fontFamily: font.black, color: colors.title, textAlign: 'center' },
  sub: { fontSize: 16, lineHeight: 24, fontFamily: font.regular, color: colors.muted, textAlign: 'center', writingDirection: 'rtl' },
  linkNote: { fontSize: 13, lineHeight: 19, fontFamily: font.regular, color: colors.muted, textAlign: 'center', writingDirection: 'rtl' },
  says: { flex: 1, fontSize: 17, lineHeight: 25, fontFamily: font.bold, color: colors.text },
  moreCard: { padding: 16, gap: 6, marginTop: 10 },
  moreRow: { flexDirection: 'row-reverse', justifyContent: 'space-between' },
  quotaPill: { flexShrink: 0, flexDirection: 'row-reverse', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 10, borderRadius: 12, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.yellow, boxShadow: `inset 0 -3px 0 ${colors.yellowDark}` },
  quota: { color: colors.ink, fontSize: 14, fontFamily: font.extraBold },
  low: { alignSelf: 'center' },
  lowText: { fontSize: 14, fontFamily: font.medium, color: colors.muted },
  lowLink: { fontFamily: font.bold, color: colors.blue, textDecorationLine: 'underline' },
  messages: { flexGrow: 1, paddingHorizontal: 18, paddingTop: 4, paddingBottom: 18, gap: 16, ...WIDE },
  // The writing box takes the spare height, so a tall phone has no empty band above the button.
  examples: { flexGrow: 1, gap: 12 },
  prompt: { fontSize: 33, lineHeight: 44, fontFamily: font.black, color: colors.yellow, textAlign: 'center' },
  pitch: { fontSize: 17, lineHeight: 24, fontFamily: font.bold, color: colors.text, textAlign: 'center', marginTop: -4 },
  paper: { ...fieldStyle, flexGrow: 1, maxHeight: 220, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
  clip: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  topic: { flexGrow: 1, minHeight: 56, textAlignVertical: 'top', fontFamily: font.medium, fontSize: 17, color: colors.fieldText },
  photoRow: { flexDirection: 'row-reverse', justifyContent: 'space-between' },
  // The button takes the whole row, so its width never depends on measuring the label (Safari sometimes measures it short).
  photo: { flex: 1, flexDirection: 'row-reverse', gap: 8, alignItems: 'center', minHeight: 44 },
  photoText: { flexShrink: 0, fontFamily: font.bold, fontSize: 16, color: colors.purpleDark, ...(Platform.OS === 'web' && ({ whiteSpace: 'nowrap' } as object)) },
  gradeHead: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginBottom: -6 },
  vowels: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  vowelLabel: { fontFamily: font.medium, fontSize: 15, color: colors.text },
  exampleRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  example: { borderRadius: 12, borderWidth: 3, borderColor: colors.ink, minHeight: 40, justifyContent: 'center', backgroundColor: colors.tag, boxShadow: `inset 0 -3px 0 ${colors.tagBevel}, 0 0 0 2px ${colors.rim}`, paddingHorizontal: 12 },
  exampleText: { fontFamily: font.extraBold, fontSize: 14, color: colors.tagText },
  assistantRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  bubble: { borderRadius: 18, borderWidth: 3, borderColor: colors.ink, paddingVertical: 12, paddingHorizontal: 15, gap: 8 },
  user: { alignSelf: 'flex-start', maxWidth: '82%', backgroundColor: colors.parentBubble, borderBottomLeftRadius: 3 },
  bubbleText: { fontSize: 16, lineHeight: 23, fontFamily: font.regular, color: colors.text },
  userText: { color: '#fff' },
  preview: { padding: 16, paddingBottom: 6 },
  previewTitle: { fontFamily: font.bold, fontSize: 21, lineHeight: 28, color: colors.text, marginBottom: 4 },
  more: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  moreText: { fontFamily: font.bold, fontSize: 15, color: colors.blue },
  question: { paddingVertical: 11, gap: 3, borderBottomWidth: 1, borderColor: colors.rim },
  questionText: { fontFamily: font.regular, fontSize: 16, lineHeight: 23, color: colors.text },
  option: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: colors.muted, paddingRight: 12 },
  similar: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.blueSoft, paddingVertical: 10, paddingHorizontal: 12 },
  similarText: { flex: 1, fontFamily: font.bold, fontSize: 15, color: colors.text },
  choose: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 16, gap: 12, ...WIDE },
  worlds: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  world: { width: '47%', flexGrow: 1, height: 96, borderRadius: 18, borderWidth: 3, borderColor: colors.ink },
  worldOn: { borderColor: colors.yellow, boxShadow: '0 0 14px 2px rgba(250,198,2,0.6)' },
  worldIllustration: { position: 'absolute', left: 2, top: 1, width: 80, height: 80 },
  worldName: { position: 'absolute', bottom: 8, right: 8, backgroundColor: '#fff', borderRadius: 10, borderWidth: 2, borderColor: colors.ink, paddingHorizontal: 9, paddingVertical: 3 },
  worldNameText: { fontFamily: font.extraBold, fontSize: 15, color: colors.ink },
  worldCheck: { position: 'absolute', top: 5, right: 5, width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  chooseTitle: { fontFamily: font.bold, fontSize: 17, color: colors.text, marginTop: 4 },
  way: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, minHeight: 64, paddingHorizontal: 12, borderRadius: 16, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.card, boxShadow: `inset 0 0 0 2px ${colors.rim}` },
  wayOn: { borderColor: colors.yellow, backgroundColor: colors.blueSoft, boxShadow: '0 0 14px 2px rgba(250,198,2,0.5)' },
  wayTitle: { fontFamily: font.bold, fontSize: 17, color: colors.text },
  waySub: { fontFamily: font.regular, fontSize: 14, color: colors.muted },
  chooseBottom: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 24, ...WIDE },
  grades: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  gradeLabel: { fontFamily: font.bold, fontSize: 16, color: colors.text },
  grade: { flex: 1, height: 46, borderRadius: 13, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.tag, boxShadow: `inset 0 -4px 0 ${colors.tagBevel}`, alignItems: 'center', justifyContent: 'center' },
  gradeOn: { backgroundColor: colors.yellow, boxShadow: `inset 0 -4px 0 ${colors.yellowDark}` },
  gradeText: { fontFamily: font.extraBold, fontSize: 18, color: colors.tagText },
  thumbRow: { flexDirection: 'row-reverse', gap: 8, flexWrap: 'wrap' },
  pending: { paddingHorizontal: 16, paddingBottom: 6, ...WIDE },
  thumb: { width: 64, height: 64, borderRadius: 14, backgroundColor: colors.border },
  remove: { position: 'absolute', top: 2, left: 5, color: '#fff', fontFamily: font.bold, textShadowColor: '#000', textShadowRadius: 3 },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.medium, paddingHorizontal: 4 },
  bottom: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 12, gap: 12, ...WIDE },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  inputPill: { ...fieldStyle, flex: 1, flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 10, minHeight: 52, marginBottom: 4 },
  input: { flex: 1, minHeight: 46, maxHeight: 120, paddingHorizontal: 6, paddingVertical: 11, fontSize: 17, lineHeight: 23, fontFamily: font.medium, color: colors.fieldText },
  iconBtn: { width: 48, height: 52, borderRadius: 14, backgroundColor: colors.purple, borderWidth: 3, borderColor: colors.ink, boxShadow: `inset 0 -4px 0 ${colors.purpleDark}`, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  send: { width: 48, height: 52, borderRadius: 14, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
