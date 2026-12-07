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
  Text,
  TextInput,
  View,
} from 'react-native';

import { AiConsentSheet } from '../../components/AiConsentSheet';
import { FeedbackGift } from '../../components/FeedbackForm';
import { Background, Button, cardStyle, colors, edge, font, Icon, IconButton, Mascot, rtl, ScreenHeader, shadow } from '../../components/ui';
import { aiConsent } from '../../lib/aiConsent';
import { useAuth } from '../../lib/auth';
import { ltrMath } from '../../lib/bidi';
import { canBuyPacks } from '../../lib/packs';
import { findSimilar } from '../../lib/similar';
import { firstRequest } from '../../lib/request';
import { listLibraryWithBuiltins, store } from '../../lib/store';
import { ChatImage, ChatMessage, CONFIRM_TEXT, ConnectionError, GAME_STYLES, GAME_THEMES, GamePreview, Quota, QuotaError, Test } from '../../lib/types';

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

const WELCOME = 'היי! מה נתרגל היום? זה יכול להיות חומר למבחן, או סתם נושא שרוצים לחזק אצל הילד. אפשר לכתוב לי, או לצלם דף עבודה.';

const LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];

/** Ready requests for a parent with no worksheet at hand: one tap starts the chat. */
const EXAMPLES = [
  ['✖️', 'לוח הכפל'],
  ['🔤', 'אנגלית: צבעים ומספרים'],
  ['➕', 'חיבור וחיסור עד 100'],
  ['📖', 'הבנת הנקרא'],
];

/** The preview as plain text, so the assistant sees in later turns what it proposed. */
function previewAsText(reply: string | undefined, preview: GamePreview): string {
  const lines = preview.questions.map((q, i) => `${i + 1}. ${q.q} (${q.options.join(' / ')})`);
  return [reply, `הצעה למשחק "${preview.title}":`, ...lines].filter(Boolean).join('\n');
}

export default function Create() {
  const router = useRouter();
  const scroll = useRef<ScrollViewInstance>(null);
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
   * Permission to send the parent's words and photos to the AI, asked before the first request (App Store 5.1.2(i)).
   * Demo mode sends nothing anywhere, so it never asks. `consentFor` holds the send waiting for an answer.
   */
  const { demoMode } = useAuth();
  const [consented, setConsented] = useState(false);
  const [consentFor, setConsentFor] = useState<{ example?: string } | null>(null);
  useFocusEffect(
    useCallback(() => {
      aiConsent.granted().then(setConsented, () => setConsented(false));
    }, []),
  );

  async function agreeToAi() {
    const waiting = consentFor;
    setConsentFor(null);
    setConsented(true);
    await aiConsent.grant().catch(() => {});
    if (waiting) send(waiting.example, true);
  }

  const remaining = quota ? Math.max(0, quota.limit - quota.used) : null;
  const outOfQuota = remaining === 0;
  const last = bubbles[bubbles.length - 1];
  const canConfirm = !busy && last?.role === 'assistant' && !!last.preview;
  /** A parent who has not made a game yet: point at the box where it starts. */
  const firstTime = quota?.used === 0 && bubbles.length === 0 && !text;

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
    setBubbles([...next, { role: 'assistant', text: `המשחקון "${test.title}" מוכן! 🎉`, test }]);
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
      if (!(e instanceof QuotaError)) setFailed({ next, confirm });
    } finally {
      lock?.release().catch(() => {});
      setBusy(null);
      refreshQuota();
    }
  }

  /** Sends what the parent typed, or `example` when they tapped a ready request. */
  function send(example?: string, justAgreed = false) {
    const typed = example ?? text;
    if (busy || (!typed.trim() && attached.length === 0)) return;
    // Nothing leaves the phone before the parent agrees; what they wrote and attached stays until then.
    if (!demoMode && !consented && !justAgreed) return setConsentFor({ example });
    const request = bubbles.length === 0 ? firstRequest(typed, grade, vowels) : typed.trim();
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

  return (
    <Background>
      <ScreenHeader title="משחק חדש">
        {remaining !== null &&
          (CAN_BUY ? (
            // Reads as a button to buy more, not only as a count.
            <Pressable accessibilityRole="button" accessibilityLabel={`נשארו ${remaining} משחקים. לקנות עוד`} onPress={() => router.push('/shop')} style={[styles.quotaPill, shadow]}>
              <Text style={styles.quota}>נשארו {remaining}</Text>
              <View style={[styles.quotaMore, edge(colors.yellowDark, 2)]}>
                <Icon name="plus" size={14} color={colors.yellowInk} />
                <Text style={styles.quotaMoreText}>עוד משחקים</Text>
              </View>
            </Pressable>
          ) : (
            <View accessibilityLabel={`נשארו ${remaining} משחקים`} style={[styles.quotaPill, styles.quotaOnly, shadow]}>
              <Text style={styles.quota}>נשארו {remaining}</Text>
            </View>
          ))}
      </ScreenHeader>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={60}>
        {bubbles.length > 0 && (
          <View style={styles.topBar}>
            <Button
              title="שיחה חדשה"
              icon="refresh"
              variant="soft"
              onPress={() => {
                setBubbles([]);
                setError(null);
                setFailed(null);
              }}
            />
          </View>
        )}

        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={styles.messages}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
          <View style={styles.assistantRow}>
            <Mascot size={56} />
            <View style={[styles.bubble, styles.assistant, shadow]}>
              <Text style={[styles.bubbleText, rtl]}>{WELCOME}</Text>
            </View>
          </View>

          {bubbles.length === 0 && !outOfQuota && (
            <View style={styles.examples}>
              <View style={styles.exampleRow}>
                <Text style={styles.examplesLabel}>למשל:</Text>
                {EXAMPLES.map(([emoji, ex]) => (
                  <Pressable
                    key={ex}
                    accessibilityRole="button"
                    onPress={() => send(ex)}
                    disabled={!!busy}
                    style={({ pressed }) => [styles.example, pressed && { opacity: 0.6 }]}>
                    <Text style={styles.exampleText}>{`${emoji} ${ex}`}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {bubbles.map((b, i) =>
            b.role === 'user' ? (
              <View key={i} style={[styles.bubble, styles.user, shadow]}>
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
                <View style={styles.assistantRow}>
                  <Mascot size={56} />
                  <View style={[styles.bubble, styles.assistant, shadow, (!!b.test || !!b.similar) && { flex: 1 }]}>
                    <Text style={[styles.bubbleText, rtl]}>
                      {b.similar
                        ? 'יש כבר במאגר משחק שמתאים לזה. אפשר לשחק בו מיד, בלי להשתמש במשחק מהמכסה:'
                        : b.preview
                          ? 'מעולה! הנה השאלות שהכנתי. רוצים לשנות משהו? כתבו לי.'
                          : ltrMath(b.text)}
                    </Text>
                    {b.similar?.games.map((g) => (
                      <Pressable
                        key={g.id}
                        accessibilityRole="button"
                        onPress={() => router.push(`/play/${g.id}`)}
                        style={({ pressed }) => [styles.similar, pressed && { opacity: 0.6 }]}>
                        <Icon name="play" size={18} color={colors.blue} />
                        <Text style={[styles.similarText, rtl]}>{ltrMath(g.title)}</Text>
                      </Pressable>
                    ))}
                    {b.similar && !b.similar.answered && (
                      <Button title="ליצור משחק חדש בכל זאת" variant="soft" style={{ marginTop: 4 }} disabled={!!busy} onPress={createAnyway} />
                    )}
                    {b.test && (
                      <>
                        <Text style={[styles.readyText, rtl]}>אפשר לשחק בו ולשלוח אותו לילד מהמשחקים שלי. הוא פרטי, ורק אתם רואים אותו. כדי לשתף אותו עם הורים אחרים, אפשר לפרסם אותו במאגר הכללי מהתפריט ⋮.</Text>
                        <Button
                          title="למשחקים שלי"
                          icon="starSolid"
                          variant="primary"
                          style={{ marginTop: 4 }}
                          onPress={() => router.navigate({ pathname: '/mine', params: { new: b.test!.id } })}
                        />
                      </>
                    )}
                  </View>
                </View>
                {b.preview && (
                  <QuestionList preview={b.preview} />
                )}
              </View>
            ),
          )}

          {busy && (
            <View style={styles.assistantRow}>
              <Mascot size={56} />
              <View style={[styles.bubble, styles.assistant, styles.busy, shadow]}>
                <ActivityIndicator color={colors.blue} />
                <Text style={[styles.bubbleText, rtl, { flexShrink: 1 }]}>
                  {busy === 'game'
                    ? 'בונה את המשחק במיוחד בשבילכם... קצת סבלנות 🙏'
                    : busy === 'check'
                      ? 'החיבור נקטע. בודק אם המשחק כבר מוכן...'
                      : 'חושב על השאלות...'}
                </Text>
              </View>
            </View>
          )}
          {error && <Text style={[styles.error, rtl]}>{error}</Text>}
          {failed && !busy && <Button title="נסו שוב 🔄" variant="primary" onPress={() => ask(failed.next, failed.confirm)} />}
        </ScrollView>

        {attached.length > 0 && (
          <View style={[styles.thumbRow, styles.pending]}>
            {attached.map((img, j) => (
              <Pressable key={j} onPress={() => setAttached((prev) => prev.filter((_, k) => k !== j))}>
                <Image source={{ uri: `data:${img.mediaType};base64,${img.base64}` }} style={styles.thumb} />
                <Text style={styles.remove}>✕</Text>
              </Pressable>
            ))}
          </View>
        )}

        {outOfQuota ? (
          <View style={styles.bottom}>
            <Text style={styles.limit}>הגעתם למכסה של {quota!.limit} משחקונים. אפשר להמשיך לשחק במשחקונים שיצרתם ובמאגר המוכן.</Text>
            <FeedbackGift onSent={refreshQuota} />
            {CAN_BUY && <Button title="רוצה עוד משחקים ✨" variant="create" big onPress={() => router.push('/shop')} />}
          </View>
        ) : (
          <View style={styles.bottom}>
            {bubbles.length === 0 && (
              <View style={styles.grades}>
                <Text style={styles.gradeLabel}>כיתה</Text>
                {LETTERS.map((g) => (
                  <Pressable
                    key={g}
                    accessibilityRole="button"
                    accessibilityLabel={`כיתה ${g}`}
                    accessibilityState={{ selected: grade === g }}
                    onPress={() => setGrade(grade === g ? null : g)}
                    style={[styles.grade, grade === g && [styles.gradeOn, edge(colors.yellowDark, 3)]]}>
                    <Text style={[styles.gradeText, grade === g && { color: colors.yellowInk, fontFamily: font.extraBold }]}>{g}׳</Text>
                  </Pressable>
                ))}
                <Pressable
                  accessibilityRole="switch"
                  accessibilityLabel="משחק מנוקד"
                  accessibilityState={{ checked: vowels }}
                  onPress={() => setVowels(!vowels)}
                  style={[styles.grade, styles.vowels, vowels && [styles.gradeOn, edge(colors.yellowDark, 3)]]}>
                  <Text style={[styles.gradeText, vowels && { color: colors.yellowInk, fontFamily: font.extraBold }]}>מְנֻקָּד</Text>
                </Pressable>
              </View>
            )}
            {canConfirm && (
              <Button title="השאלות טובות · בוחרים עולם" variant="go" big onPress={() => setChoosing(true)} />
            )}
            {remaining !== null && remaining > 0 && remaining <= 2 && bubbles.length === 0 && (
              <Pressable accessibilityRole={CAN_BUY ? 'button' : 'text'} disabled={!CAN_BUY} onPress={() => router.push('/shop')} style={styles.low}>
                <Text style={[styles.lowText, rtl]}>
                  {remaining === 1 ? 'נשאר לכם משחק אחד' : `נשארו לכם ${remaining} משחקים`}
                  {CAN_BUY && (
                    <>
                      {' · '}
                      <Text style={styles.lowLink}>לקבלת עוד</Text>
                    </>
                  )}
                </Text>
              </Pressable>
            )}
            {firstTime && (
              <View style={styles.tip}>
                <Text style={[styles.tipText, rtl]}>✍️ כתבו כאן מה הילד לומד, ואני אהפוך את זה למשחק</Text>
                <View style={styles.tipArrow} />
              </View>
            )}
            <View style={styles.inputRow}>
              <Pressable accessibilityLabel="שליחה" onPress={() => send()} disabled={!!busy} style={[styles.send, edge(colors.blueDark), busy && { opacity: 0.5 }]}>
                <Icon name="send" size={24} color="#fff" />
              </Pressable>
              <View style={[styles.inputPill, firstTime && styles.inputPillTip]}>
                <TextInput
                  style={[styles.input, rtl, NO_OUTLINE]}
                  value={text}
                  onChangeText={setText}
                  placeholder={canConfirm ? 'לשינויים כתבו כאן...' : 'על מה ליצור משחק?'}
                  placeholderTextColor={colors.muted}
                  multiline
                  rows={1}
                  editable={!busy}
                />
              </View>
              {Platform.OS !== 'web' && (
                <Pressable accessibilityLabel="צילום" onPress={() => pick(true)} disabled={!!busy} style={styles.iconBtn}>
                  <Icon name="camera" size={24} color={colors.blue} />
                </Pressable>
              )}
              <Pressable accessibilityLabel="צירוף תמונה" onPress={() => pick(false)} disabled={!!busy} style={styles.iconBtn}>
                <Icon name="clip" size={24} color={colors.blue} />
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>

      <AiConsentSheet visible={!!consentFor} onAgree={agreeToAi} onDecline={() => setConsentFor(null)} />
      <Modal visible={choosing} animationType="slide" onRequestClose={() => setChoosing(false)}>
        <Background>
          <ScreenHeader title="באיזה עולם משחקים?" back={<IconButton icon="back" label="חזרה לשאלות" onPress={() => setChoosing(false)} />} />
          <ScrollView contentContainerStyle={styles.choose}>
            <View style={styles.worlds}>
              {GAME_THEMES.map((o) => {
                const look = WORLD_LOOK[o.id] ?? WORLD_LOOK.surprise;
                const on = theme === o.id;
                const [emoji, ...name] = o.label.split(' ');
                return (
                  <Pressable
                    key={o.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={name.join(' ')}
                    onPress={() => setTheme(o.id)}
                    style={[styles.world, { backgroundColor: look.bg }, edge(on ? colors.yellowDark : look.edge, 5), on && styles.worldOn]}>
                    <Text style={styles.worldEmoji}>{emoji}</Text>
                    <View style={styles.worldName}>
                      <Text style={styles.worldNameText}>{name.join(' ')}</Text>
                    </View>
                    {on && (
                      <View style={styles.worldCheck}>
                        <Icon name="check" size={14} color={colors.yellowInk} />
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
                  style={[styles.way, on && styles.wayOn, on && edge('#C9C2FB')]}>
                  <View style={[styles.wayIcon, { backgroundColor: on ? colors.blue : info.soft }]}>
                    <Icon name={info.icon} size={24} color={on ? '#fff' : info.ink} />
                  </View>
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
              title="יוצרים את המשחק"
              variant="create"
              big
              onPress={() => {
                setChoosing(false);
                ask([...bubbles, { role: 'user', text: CONFIRM_TEXT }], true);
              }}
            />
          </View>
        </Background>
      </Modal>
    </Background>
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

/** How many questions the short view of a proposal shows. */
const SHORT = 3;

/** The proposed questions: a short list at first, the full questions and answers on request. */
function QuestionList({ preview }: { preview: GamePreview }) {
  const [open, setOpen] = useState(false);
  const count = preview.questions.length;
  return (
    <View style={[cardStyle, styles.preview]}>
      <Text style={[styles.previewTitle, rtl]}>{count} שאלות מוכנות</Text>
      <Text style={[styles.previewCount, rtl]}>{ltrMath(preview.title)}</Text>
      {(open ? preview.questions : preview.questions.slice(0, SHORT)).map((q, qi) => (
        <View key={qi} style={[styles.question, styles.questionBorder]}>
          <View style={styles.questionRow}>
            <View style={styles.checkDot}>
              <Icon name="check" size={13} color="#fff" />
            </View>
            <Text style={[styles.questionText, rtl]} numberOfLines={open ? undefined : 1}>
              {ltrMath(q.q)}
            </Text>
          </View>
          {open &&
            q.options.map((o, oi) => (
              <Text key={oi} style={[styles.option, rtl]}>
                {LETTERS[oi] ?? oi + 1}׳ {ltrMath(o)}
              </Text>
            ))}
        </View>
      ))}
      <Pressable accessibilityRole="button" onPress={() => setOpen(!open)} style={styles.more}>
        <Text style={styles.moreText}>{open ? 'תצוגה מקוצרת ▴' : `כל ${count} השאלות והתשובות ▾`}</Text>
      </Pressable>
    </View>
  );
}

// The browser's focus ring; the pill already frames the input.
/** False on iPhone and iPad, where the app offers no purchases (see canBuyPacks). */
const CAN_BUY = canBuyPacks();

const NO_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;
const WIDE = { width: '100%', maxWidth: 600, alignSelf: 'center' } as const;

/** How each world's tile looks on the "which world" screen. */
const WORLD_LOOK: Record<string, { bg: string; edge: string }> = {
  surprise: { bg: '#7E64FF', edge: '#3B22C9' },
  space: { bg: '#241B5E', edge: '#120C38' },
  football: { bg: '#15994A', edge: '#0E6B33' },
  kingdom: { bg: '#F472B6', edge: '#C2408A' },
  unicorns: { bg: '#C084FC', edge: '#9333EA' },
  dinosaurs: { bg: '#2BA55E', edge: '#1C7A43' },
  animals: { bg: '#FF9F43', edge: '#D4731A' },
  sea: { bg: '#0EA5E9', edge: '#0773A6' },
};

const STYLE_INFO: Record<string, { title: string; sub: string; icon: 'map' | 'list'; soft: string; ink: string }> = {
  adventure: { title: 'מסע במפה', sub: 'שלבים, כוכבים ופרסים בדרך', icon: 'map', soft: '#EAE6FF', ink: '#5B3DF5' },
  quiz: { title: 'שאלון אמריקאי', sub: 'שאלה אחרי שאלה, בקצב שלכם', icon: 'list', soft: '#E0F2FE', ink: '#0773A6' },
};

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row-reverse', alignItems: 'center', paddingHorizontal: 20, ...WIDE },
  quotaPill: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: 9999, paddingRight: 12, padding: 4 },
  quotaOnly: { paddingHorizontal: 14, paddingVertical: 8 },
  quota: { color: colors.text, fontSize: 14, fontFamily: font.bold },
  quotaMore: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, backgroundColor: colors.yellow, borderRadius: 9999, paddingHorizontal: 10, paddingVertical: 6 },
  quotaMoreText: { color: colors.yellowInk, fontSize: 13, fontFamily: font.extraBold },
  low: { alignSelf: 'center' },
  lowText: { fontSize: 14, fontFamily: font.medium, color: colors.muted },
  lowLink: { fontFamily: font.extraBold, color: colors.blue, textDecorationLine: 'underline' },
  messages: { padding: 20, paddingTop: 8, gap: 14, ...WIDE },
  examples: { marginRight: 66 },
  examplesLabel: { fontFamily: font.bold, fontSize: 13, color: colors.muted },
  exampleRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  example: { borderRadius: 999, borderWidth: 1.5, borderColor: colors.border, paddingVertical: 4, paddingHorizontal: 10 },
  exampleText: { fontFamily: font.regular, fontSize: 13, color: colors.muted },
  assistantRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  bubble: { borderRadius: 18, paddingVertical: 12, paddingHorizontal: 16, gap: 8 },
  assistant: { flexShrink: 1, backgroundColor: colors.aiBubble, borderBottomRightRadius: 4 },
  user: { alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: colors.parentBubble, borderBottomLeftRadius: 4 },
  busy: { flexDirection: 'row-reverse', alignItems: 'center' },
  bubbleText: { fontSize: 17, lineHeight: 24, fontFamily: font.bold, color: colors.text },
  userText: { color: '#fff', fontFamily: font.medium },
  preview: { paddingVertical: 14, paddingHorizontal: 16 },
  previewTitle: { fontFamily: font.black, fontSize: 17, color: colors.text },
  previewCount: { fontFamily: font.regular, fontSize: 14, color: colors.muted, marginBottom: 6 },
  more: { alignSelf: 'stretch', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderColor: colors.bgTop },
  moreText: { fontFamily: font.bold, fontSize: 15, color: colors.blue },
  question: { paddingVertical: 10, gap: 3 },
  questionBorder: { borderTopWidth: 1, borderColor: colors.bgTop },
  questionRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  checkDot: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  questionText: { flex: 1, fontFamily: font.medium, fontSize: 16, lineHeight: 22, color: colors.text },
  option: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: colors.muted, paddingRight: 36 },
  similar: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, borderRadius: 14, backgroundColor: colors.blueSoft, paddingVertical: 10, paddingHorizontal: 12 },
  similarText: { flex: 1, fontFamily: font.bold, fontSize: 15, color: colors.text },
  readyText: { fontFamily: font.medium, fontSize: 15, lineHeight: 21, color: colors.text },
  choose: { paddingHorizontal: 20, paddingBottom: 16, gap: 10, ...WIDE },
  worlds: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  world: { width: '47%', flexGrow: 1, height: 92, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  worldOn: { borderWidth: 4, borderColor: colors.yellow },
  worldEmoji: { fontSize: 38, lineHeight: 46, marginBottom: 16 },
  worldName: { position: 'absolute', bottom: 8, right: 8, backgroundColor: '#fff', borderRadius: 9999, paddingHorizontal: 10, paddingVertical: 4 },
  worldNameText: { fontFamily: font.extraBold, fontSize: 15, color: colors.text },
  worldCheck: { position: 'absolute', top: 8, left: 8, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' },
  chooseTitle: { fontFamily: font.black, fontSize: 17, color: colors.text, marginTop: 6 },
  way: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, minHeight: 66, paddingHorizontal: 14, borderRadius: 18, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card },
  wayOn: { borderWidth: 3, borderColor: colors.blue, marginBottom: 4 },
  wayIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  wayTitle: { fontFamily: font.extraBold, fontSize: 17, color: colors.text },
  waySub: { fontFamily: font.regular, fontSize: 14, color: colors.muted },
  chooseBottom: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, ...WIDE },
  grades: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  gradeLabel: { fontFamily: font.bold, fontSize: 15, color: colors.text, marginLeft: 4 },
  grade: { flex: 1, height: 40, borderRadius: 12, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  gradeOn: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  gradeText: { fontFamily: font.bold, fontSize: 16, color: colors.text },
  vowels: { flex: 0, flexShrink: 0, minWidth: 72, paddingHorizontal: 10, marginRight: 4 },
  thumbRow: { flexDirection: 'row-reverse', gap: 8, flexWrap: 'wrap' },
  pending: { paddingHorizontal: 16, paddingBottom: 6, ...WIDE },
  thumb: { width: 64, height: 64, borderRadius: 14, backgroundColor: colors.border },
  remove: { position: 'absolute', top: 2, left: 5, color: '#fff', fontFamily: font.bold, textShadowColor: '#000', textShadowRadius: 3 },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.medium, paddingHorizontal: 4 },
  limit: { padding: 8, color: colors.muted, fontSize: 15, fontFamily: font.regular, textAlign: 'center' },
  bottom: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10, gap: 10, ...WIDE },
  tip: { alignSelf: 'center', backgroundColor: colors.blue, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 14, marginBottom: -2 },
  tipText: { fontFamily: font.bold, fontSize: 14, color: '#fff' },
  tipArrow: { position: 'absolute', bottom: -6, alignSelf: 'center', width: 12, height: 12, backgroundColor: colors.blue, transform: [{ rotate: '45deg' }] },
  inputPillTip: { borderColor: colors.blue },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  inputPill: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', backgroundColor: colors.card, borderRadius: 16, borderWidth: 2, borderColor: colors.border, paddingHorizontal: 10, minHeight: 52, marginBottom: 4 },
  input: { flex: 1, minHeight: 48, maxHeight: 120, paddingHorizontal: 6, paddingVertical: 12, fontSize: 17, lineHeight: 23, fontFamily: font.regular, color: colors.text },
  iconBtn: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  send: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
