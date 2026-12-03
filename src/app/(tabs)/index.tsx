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

import { Background, Button, cardStyle, colors, font, images, Mascot, rtl, ScreenHeader, shadow } from '../../components/ui';
import { ltrMath } from '../../lib/bidi';
import { store } from '../../lib/store';
import { ChatImage, ChatMessage, CONFIRM_TEXT, ConnectionError, GAME_STYLES, GAME_THEMES, GamePreview, Quota, QuotaError, Test } from '../../lib/types';

interface Bubble extends ChatMessage {
  /** Proposed questions, waiting for the parent's approval. */
  preview?: GamePreview;
  /** Set on the assistant bubble that announces a finished game. */
  test?: Test;
  published?: boolean;
}

const WELCOME = 'היי! מה נתרגל היום? זה יכול להיות חומר למבחן, או סתם נושא שרוצים לחזק אצל הילד. אפשר לכתוב לי, או לצלם דף עבודה.';

const LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];

/** The preview as plain text, so the assistant sees in later turns what it proposed. */
function previewAsText(reply: string | undefined, preview: GamePreview): string {
  const lines = preview.questions.map((q, i) => `${i + 1}. ${q.q} (${q.options.join(' / ')})`);
  return [reply, `הצעה למבחן "${preview.title}":`, ...lines].filter(Boolean).join('\n');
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

  const refreshQuota = useCallback(() => {
    store.quota().then(setQuota).catch(() => setQuota(null));
  }, []);
  useFocusEffect(refreshQuota);

  const remaining = quota ? Math.max(0, quota.limit - quota.used) : null;
  const outOfQuota = remaining === 0;
  const last = bubbles[bubbles.length - 1];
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
      const history: ChatMessage[] = next.map(({ role, text: t, images: i }) => ({ role, text: t, images: i }));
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

  function send() {
    if (busy || (!text.trim() && attached.length === 0)) return;
    const mine: Bubble = { role: 'user', text: text.trim(), images: attached.length ? attached : undefined };
    setText('');
    setAttached([]);
    ask([...bubbles, mine], false);
  }

  async function publish(index: number) {
    const b = bubbles[index];
    if (!b.test) return;
    try {
      await store.setPublic(b.test.id, true);
      setBubbles((prev) => prev.map((x, i) => (i === index ? { ...x, published: true } : x)));
    } catch {
      setError('ההוספה למאגר נכשלה');
    }
  }

  return (
    <Background>
      <ScreenHeader title="יוצרים מבחן חדש" icon={images.mascot} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={60}>
        <View style={styles.topBar}>
          <Pressable accessibilityLabel="עוד מבחנים" onPress={() => router.push('/shop')} style={styles.quotaPill}>
            <Text style={styles.quota}>{remaining === null ? '' : `⭐ נשארו ${remaining} מתוך ${quota!.limit}`}</Text>
          </Pressable>
          {bubbles.length > 0 && <Button
              title="שיחה חדשה"
              variant="soft"
              onPress={() => {
                setBubbles([]);
                setError(null);
                setFailed(null);
              }}
            />}
        </View>

        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={styles.messages}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
          <View style={styles.assistantRow}>
            <Mascot />
            <View style={[styles.bubble, styles.assistant, shadow]}>
              <Text style={[styles.bubbleText, rtl]}>{WELCOME}</Text>
            </View>
          </View>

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
                {!!b.text && <Text style={[styles.bubbleText, rtl]}>{b.text}</Text>}
              </View>
            ) : (
              <View key={i} style={{ gap: 10 }}>
                <View style={styles.assistantRow}>
                  <Mascot />
                  <View style={[styles.bubble, styles.assistant, shadow]}>
                    <Text style={[styles.bubbleText, rtl]}>
                      {b.preview ? 'מעולה! הנה השאלות שהכנתי. רוצים לשנות משהו? כתבו לי.' : b.text}
                    </Text>
                  </View>
                </View>
                {b.preview && (
                  <QuestionList preview={b.preview} />
                )}
                {b.test && (
                  <View style={[cardStyle, styles.ready]}>
                    <Button title="▶ שחקו עכשיו" variant="go" big onPress={() => router.push(`/play/${b.test!.id}`)} />
                    <Button
                      title={b.published ? '✓ נוסף למאגר הכללי' : 'הוסיפו למאגר הכללי'}
                      variant="soft"
                      big
                      disabled={b.published}
                      onPress={() => publish(i)}
                    />
                  </View>
                )}
              </View>
            ),
          )}

          {busy && (
            <View style={styles.assistantRow}>
              <Mascot />
              <View style={[styles.bubble, styles.assistant, styles.busy, shadow]}>
                <ActivityIndicator color="#fff" />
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
            <Button title="רוצה עוד מבחנים ✨" variant="create" big onPress={() => router.push('/shop')} />
          </View>
        ) : (
          <View style={styles.bottom}>
            {canConfirm && (
              <Button title="השאלות טובות, ממשיכים ←" variant="go" big onPress={() => setChoosing(true)} />
            )}
            <View style={styles.inputRow}>
              <Pressable accessibilityLabel="שליחה" onPress={send} disabled={!!busy} style={[styles.send, shadow, busy && { opacity: 0.5 }]}>
                <Text style={styles.sendText}>➤</Text>
              </Pressable>
              <View style={styles.inputPill}>
                <TextInput
                  style={[styles.input, rtl, NO_OUTLINE]}
                  value={text}
                  onChangeText={setText}
                  placeholder={canConfirm ? 'לשינויים כתבו כאן...' : 'הקלידו כאן...'}
                  placeholderTextColor={colors.muted}
                  multiline
                  rows={1}
                  editable={!busy}
                />
              </View>
              {Platform.OS !== 'web' && (
                <Pressable accessibilityLabel="צילום" onPress={() => pick(true)} disabled={!!busy} style={styles.iconBtn}>
                  <Text style={styles.icon}>📷</Text>
                </Pressable>
              )}
              <Pressable accessibilityLabel="צירוף תמונה" onPress={() => pick(false)} disabled={!!busy} style={styles.iconBtn}>
                <Text style={styles.icon}>📎</Text>
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>

      <Modal visible={choosing} transparent animationType="fade" onRequestClose={() => setChoosing(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setChoosing(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetTitle}>איך המשחק ייראה?</Text>
            <Text style={[styles.choiceTitle, rtl]}>סוג המשחק</Text>
            <View style={styles.chipRow}>
              {GAME_STYLES.map((o) => (
                <Chip key={o.id} label={o.label} selected={style === o.id} onPress={() => setStyle(o.id)} />
              ))}
            </View>
            <Text style={[styles.choiceTitle, rtl]}>עיצוב</Text>
            <View style={styles.chipRow}>
              {GAME_THEMES.map((o) => (
                <Chip key={o.id} label={o.label} selected={theme === o.id} onPress={() => setTheme(o.id)} />
              ))}
            </View>
            <Button
              title="צרו את המשחק! 🎉"
              variant="go"
              big
              style={{ marginTop: 6 }}
              onPress={() => {
                setChoosing(false);
                ask([...bubbles, { role: 'user', text: CONFIRM_TEXT }], true);
              }}
            />
            <Button title="חזרה לשאלות" variant="soft" big onPress={() => setChoosing(false)} />
          </Pressable>
        </Pressable>
      </Modal>
    </Background>
  );
}

/** How many questions the short view of a proposal shows. */
const SHORT = 3;

/** The proposed questions: a short list at first, the full questions and answers on request. */
function QuestionList({ preview }: { preview: GamePreview }) {
  const [open, setOpen] = useState(false);
  const count = preview.questions.length;
  return (
    <View style={[cardStyle, styles.preview]}>
      <Text style={[styles.previewTitle, rtl]}>{preview.title}</Text>
      <Text style={[styles.previewCount, rtl]}>{count} שאלות</Text>
      {(open ? preview.questions : preview.questions.slice(0, SHORT)).map((q, qi) => (
        <View key={qi} style={[styles.question, styles.questionBorder]}>
          <Text style={[styles.questionText, rtl]} numberOfLines={open ? undefined : 1}>
            <Text style={{ fontFamily: font.bold }}>{qi + 1}. </Text>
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
      <Pressable accessibilityRole="button" onPress={() => setOpen(!open)} style={styles.more}>
        <Text style={styles.moreText}>{open ? 'תצוגה מקוצרת ▴' : `כל ${count} השאלות והתשובות ▾`}</Text>
      </Pressable>
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

// The browser's focus ring; the pill already frames the input.
const NO_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;
const WIDE = { width: '100%', maxWidth: 600, alignSelf: 'center' } as const;

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, minHeight: 40, ...WIDE },
  quotaPill: { backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: colors.border },
  quota: { color: colors.text, fontSize: 13, fontFamily: font.medium },
  messages: { padding: 16, gap: 14, ...WIDE },
  assistantRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8 },
  bubble: { borderRadius: 22, paddingVertical: 12, paddingHorizontal: 15, gap: 8 },
  assistant: { flexShrink: 1, backgroundColor: colors.aiBubble, borderTopRightRadius: 6 },
  user: { alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: colors.parentBubble, borderTopRightRadius: 6 },
  busy: { flexDirection: 'row-reverse', alignItems: 'center' },
  bubbleText: { fontSize: 16, lineHeight: 24, fontFamily: font.medium, color: '#fff' },
  preview: { padding: 16 },
  previewTitle: { fontFamily: font.bold, fontSize: 17, color: colors.text },
  previewCount: { fontFamily: font.regular, fontSize: 13, color: colors.muted, marginBottom: 6 },
  more: { alignSelf: 'center', marginTop: 4, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 9999, backgroundColor: colors.blueSoft },
  moreText: { fontFamily: font.bold, fontSize: 14, color: colors.blue },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(30,58,95,0.55)', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 600, alignSelf: 'center', backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 26, gap: 10 },
  sheetTitle: { fontFamily: font.extraBold, fontSize: 21, color: colors.text, textAlign: 'center', marginBottom: 4 },
  question: { paddingVertical: 10, gap: 3 },
  questionBorder: { borderTopWidth: 1, borderColor: colors.border },
  questionText: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: colors.text },
  option: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: colors.muted },
  ready: { padding: 14, gap: 10 },
  choiceTitle: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  chipRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 9999, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card, paddingVertical: 8, paddingHorizontal: 14 },
  chipOn: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  chipText: { fontFamily: font.medium, fontSize: 14, color: colors.text },
  chipTextOn: { fontFamily: font.bold, color: colors.blue },
  thumbRow: { flexDirection: 'row-reverse', gap: 8, flexWrap: 'wrap' },
  pending: { paddingHorizontal: 16, paddingBottom: 6, ...WIDE },
  thumb: { width: 64, height: 64, borderRadius: 14, backgroundColor: colors.border },
  remove: { position: 'absolute', top: 2, left: 5, color: '#fff', fontFamily: font.bold, textShadowColor: '#000', textShadowRadius: 3 },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.medium, paddingHorizontal: 4 },
  limit: { padding: 8, color: colors.muted, fontSize: 15, fontFamily: font.regular, textAlign: 'center' },
  bottom: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10, gap: 10, ...WIDE },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  inputPill: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', backgroundColor: colors.card, borderRadius: 26, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 10, minHeight: 50 },
  input: { flex: 1, minHeight: 47, maxHeight: 120, paddingHorizontal: 6, paddingVertical: 12, fontSize: 16, lineHeight: 23, fontFamily: font.regular, color: colors.text },
  iconBtn: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 21, lineHeight: 26 },
  send: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: '#fff', fontSize: 20, transform: [{ scaleX: -1 }] },
});
