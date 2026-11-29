import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button, colors, font, Mascot, rtl, shadow } from '../../components/ui';
import { store } from '../../lib/store';
import { ChatImage, ChatMessage, Quota, QuotaError, Test } from '../../lib/types';

interface Bubble extends ChatMessage {
  /** Set on the assistant bubble that announces a finished game. */
  test?: Test;
  published?: boolean;
}

const WELCOME =
  'היי! על מה המבחן הבא? ספרו לי מה המקצוע, הכיתה והחומר, או צלמו את דף ההנחיות, ואכין משחקון עם קטע למידה ומבחן אינטראקטיבי.';

export default function Create() {
  const router = useRouter();
  const scroll = useRef<ScrollViewInstance>(null);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [text, setText] = useState('');
  const [images, setImages] = useState<ChatImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);

  const refreshQuota = useCallback(() => {
    store.quota().then(setQuota).catch(() => setQuota(null));
  }, []);
  useFocusEffect(refreshQuota);

  const remaining = quota ? Math.max(0, quota.limit - quota.used) : null;
  const outOfQuota = remaining === 0;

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
    setImages((prev) => [...prev, ...picked].slice(0, 4));
  }

  async function send() {
    if (busy || (!text.trim() && images.length === 0)) return;
    const mine: Bubble = { role: 'user', text: text.trim(), images: images.length ? images : undefined };
    const next = [...bubbles, mine];
    setBubbles(next);
    setText('');
    setImages([]);
    setBusy(true);
    setError(null);
    try {
      const history: ChatMessage[] = next.map(({ role, text: t, images: i }) => ({ role, text: t, images: i }));
      const result = await store.generate(history);
      if (result.test) {
        setBubbles([...next, { role: 'assistant', text: `המשחקון "${result.test.title}" מוכן! 🎉`, test: result.test }]);
      } else {
        setBubbles([...next, { role: 'assistant', text: result.reply ?? 'לא הצלחתי להבין, נסו לנסח שוב.' }]);
      }
    } catch (e) {
      setError(e instanceof QuotaError ? e.message : e instanceof Error ? e.message : 'משהו השתבש, נסו שוב');
    } finally {
      setBusy(false);
      refreshQuota();
    }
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
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <View style={styles.topBar}>
        <View style={styles.quotaPill}>
          <Text style={styles.quota}>{remaining === null ? '' : `⭐ נשארו ${remaining} מתוך ${quota!.limit}`}</Text>
        </View>
        {bubbles.length > 0 && <Button title="שיחה חדשה" variant="soft" onPress={() => setBubbles([])} />}
      </View>

      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={styles.messages}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
        <View style={styles.assistantRow}>
          <Mascot />
          <View style={[styles.bubble, styles.assistant]}>
            <Text style={[styles.bubbleText, rtl]}>{WELCOME}</Text>
          </View>
        </View>
        {bubbles.map((b, i) =>
          b.role === 'user' ? (
            <View key={i} style={[styles.bubble, styles.user]}>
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
            <View key={i} style={styles.assistantRow}>
              <Mascot />
              <View style={[styles.bubble, styles.assistant]}>
                <Text style={[styles.bubbleText, rtl]}>{b.text}</Text>
                {b.test && (
                  <View style={styles.readyRow}>
                    <Button title="▶ שחקו עכשיו" variant="go" onPress={() => router.push(`/play/${b.test!.id}`)} />
                    <Button
                      title={b.published ? '✓ נוסף למאגר הכללי' : 'הוסיפו למאגר הכללי'}
                      variant="soft"
                      disabled={b.published}
                      onPress={() => publish(i)}
                    />
                  </View>
                )}
              </View>
            </View>
          ),
        )}
        {busy && (
          <View style={styles.assistantRow}>
            <Mascot />
            <View style={[styles.bubble, styles.assistant, styles.busy]}>
              <ActivityIndicator color={colors.primary} />
              <Text style={[styles.bubbleText, rtl, { flexShrink: 1 }]}>מכין את המשחקון... זה יכול לקחת דקה או שתיים</Text>
            </View>
          </View>
        )}
        {error && <Text style={[styles.error, rtl]}>{error}</Text>}
      </ScrollView>

      {images.length > 0 && (
        <View style={[styles.thumbRow, { paddingHorizontal: 14 }]}>
          {images.map((img, j) => (
            <Pressable key={j} onPress={() => setImages((prev) => prev.filter((_, k) => k !== j))}>
              <Image source={{ uri: `data:${img.mediaType};base64,${img.base64}` }} style={styles.thumb} />
              <Text style={styles.remove}>✕</Text>
            </Pressable>
          ))}
        </View>
      )}

      {outOfQuota ? (
        <Text style={[styles.limit, rtl]}>הגעתם למכסה של {quota!.limit} משחקונים. אפשר להמשיך לשחק במשחקונים שיצרתם ובמאגר המוכן.</Text>
      ) : (
        <View style={styles.inputRow}>
          <Pressable accessibilityLabel="שליחה" onPress={send} disabled={busy} style={[styles.send, shadow, busy && { opacity: 0.5 }]}>
            <Text style={styles.sendText}>➤</Text>
          </Pressable>
          <View style={styles.inputPill}>
            <TextInput
              style={[styles.input, rtl]}
              value={text}
              onChangeText={setText}
              placeholder="הקלידו כאן..."
              placeholderTextColor={colors.muted}
              multiline
              editable={!busy}
            />
            <Pressable accessibilityLabel="בחירת תמונה" onPress={() => pick(false)} disabled={busy} style={styles.iconBtn}>
              <Text style={styles.icon}>🖼️</Text>
            </Pressable>
            {Platform.OS !== 'web' && (
              <Pressable accessibilityLabel="צילום" onPress={() => pick(true)} disabled={busy} style={styles.iconBtn}>
                <Text style={styles.icon}>📷</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 10, minHeight: 48, width: '100%', maxWidth: 600, alignSelf: 'center' },
  quotaPill: { backgroundColor: colors.yellowSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  quota: { color: colors.text, fontSize: 13, fontFamily: font.medium },
  messages: { padding: 14, gap: 12, width: '100%', maxWidth: 600, alignSelf: 'center' },
  assistantRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 8 },
  bubble: { borderRadius: 20, padding: 13, gap: 8 },
  assistant: { flexShrink: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderTopRightRadius: 6 },
  user: { alignSelf: 'flex-start', maxWidth: '82%', backgroundColor: colors.greenSoft, borderTopLeftRadius: 6 },
  busy: { flexDirection: 'row-reverse', alignItems: 'center' },
  bubbleText: { fontSize: 16, lineHeight: 24, fontFamily: font.regular, color: colors.text },
  readyRow: { gap: 8, marginTop: 4 },
  thumbRow: { flexDirection: 'row-reverse', gap: 8, flexWrap: 'wrap', paddingBottom: 6 },
  thumb: { width: 64, height: 64, borderRadius: 14, backgroundColor: colors.border },
  remove: { position: 'absolute', top: 2, left: 5, color: '#fff', fontFamily: font.bold, textShadowColor: '#000', textShadowRadius: 3 },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.regular, paddingHorizontal: 4 },
  limit: { padding: 18, color: colors.muted, fontSize: 15, fontFamily: font.regular, textAlign: 'center' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 12, paddingVertical: 10, width: '100%', maxWidth: 600, alignSelf: 'center' },
  inputPill: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', backgroundColor: colors.card, borderRadius: 26, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 10, minHeight: 50 },
  input: { flex: 1, minHeight: 48, maxHeight: 120, paddingHorizontal: 6, paddingVertical: 13, fontSize: 16, fontFamily: font.regular, color: colors.text },
  iconBtn: { height: 48, justifyContent: 'center', paddingHorizontal: 4 },
  icon: { fontSize: 22 },
  send: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: '#fff', fontSize: 20, transform: [{ scaleX: -1 }] },
});
