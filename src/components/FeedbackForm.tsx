import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { getFeedbackPrompt, setFeedbackPrompt } from '../lib/feedback';
import { store } from '../lib/store';
import { feedbackCharsMissing } from '../lib/types';
import { fieldStyle, Button, cardStyle, colors, font, Icon, LinkButton, Mascot, rtl, pressedStyle, Sheet } from './ui';

/**
 * 1-5 stars and at least a few words, sent to the app owner. Once sent, the thank-you (and the games the
 * first feedback adds) shows right here, where the parent pressed "send". `onSent` gets the games
 * added; `onDone` closes whatever holds the form.
 */
export function FeedbackForm({ onSent, onDone }: { onSent?: (added: number) => void; onDone: () => void }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The games the feedback added, once sent. */
  const [added, setAdded] = useState<number | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const games = await store.sendFeedback(rating, text);
      await setFeedbackPrompt('sent').catch(() => {});
      setAdded(games);
      onSent?.(games);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'שליחת חוות הדעת נכשלה');
    } finally {
      setBusy(false);
    }
  }

  const missing = feedbackCharsMissing(text);

  if (added !== null) {
    return (
      <View style={styles.done}>
        <Mascot size={104} pose="winning" />
        <Text style={styles.doneTitle}>תודה</Text>
        {added > 0 ? (
          <View style={styles.giftBox}>
            <Text style={styles.giftBig}>עוד {added} משחקים</Text>
            <Text style={styles.giftSmall}>הוספנו אותם לחשבון שלכם</Text>
          </View>
        ) : (
          <Text style={styles.doneText}>קיבלנו את חוות הדעת, היא עוזרת לנו להשתפר.</Text>
        )}
        {added > 0 && (
          <Button
            title="ליצור משחק עכשיו"
            icon="plus"
            variant="create"
            big
            onPress={() => {
              onDone();
              router.push('/');
            }}
          />
        )}
        <Button title="סגירה" variant="soft" big onPress={onDone} />
      </View>
    );
  }

  return (
    <View style={styles.form}>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} כוכבים`} hitSlop={6} onPress={() => setRating(n)} style={({ pressed }) => pressed && pressedStyle}>
            <Icon name="starSolid" size={40} color={n <= rating ? colors.yellow : colors.off} />
          </Pressable>
        ))}
      </View>
      <TextInput
        style={[styles.input, rtl]}
        value={text}
        onChangeText={setText}
        placeholder="מה אהבתם? מה היה חסר?"
        placeholderTextColor={colors.fieldMuted}
        multiline
        maxLength={2000}
      />
      {error && <Text style={[styles.error, rtl]}>{error}</Text>}
      <Button
        title={rating && missing ? `כתבו עוד ${missing === 1 ? 'תו אחד' : `${missing} תווים`}` : 'שליחת משוב'}
        variant="primary"
        big
        disabled={!rating || missing > 0 || busy}
        onPress={send}
      />
    </View>
  );
}

/** The feedback form in a bottom sheet. `gift` reminds the parent of the 2 games for a first feedback. */
export function FeedbackSheet({ visible, onClose, onSent, gift }: { visible: boolean; onClose: () => void; onSent?: (added: number) => void; gift?: boolean }) {
  // Once sent, the thank-you replaces the question.
  const [done, setDone] = useState(false);
  function close() {
    setDone(false);
    onClose();
  }
  return (
    <Sheet visible={visible} title={done ? undefined : gift ? 'איך היה המשחק?' : 'מה דעתכם על האפליקציה?'} onClose={close}>
      {gift && !done && <Text style={[styles.text, rtl]}>על המשוב הראשון מקבלים שני משחקים במתנה, בכל דירוג.</Text>}
      {/* A fresh form each time the sheet opens. */}
      {visible && (
        <FeedbackForm
          onSent={(added) => {
            setDone(true);
            onSent?.(added);
          }}
          onDone={close}
        />
      )}
    </Sheet>
  );
}

/** Whether a first feedback, and the 2 games it adds, is still open on this device. */
export function useFirstFeedback(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    getFeedbackPrompt().then((p) => setOpen(p !== 'sent'), () => setOpen(false));
  }, []);
  return open;
}

/**
 * Offers 2 free games for a first feedback, as a line, a card or a text link. Hides itself once
 * feedback was sent from this device. Opens the feedback sheet. `onSent` runs when the sheet closes
 * after sending, so the screen behind can update without taking the thank-you away.
 */
export function FeedbackGift({ look = 'line', onSent, onDismiss }: { look?: 'line' | 'card' | 'link'; onSent?: (added: number) => void; onDismiss?: () => void }) {
  const first = useFirstFeedback();
  const [gone, setGone] = useState(false);
  const [open, setOpen] = useState(false);
  const sent = useRef<number | null>(null);
  if (!first || gone) return null;
  return (
    <>
      {look === 'link' ? (
        <LinkButton title="לכתיבת משוב" onPress={() => setOpen(true)} />
      ) : look === 'card' ? (
        <View style={[cardStyle, styles.card]}>
          {onDismiss && (
            <Pressable accessibilityRole="button" accessibilityLabel="סגירה" hitSlop={12} onPress={onDismiss} style={({ pressed }) => [styles.dismiss, pressed && pressedStyle]}>
              <Icon name="close" size={18} color={colors.muted} />
            </Pressable>
          )}
          <View style={styles.cardHead}>
            <Mascot size={64} pose="winning" />
            <Text style={[styles.cardTitle, rtl]}>איך היה המשחק?</Text>
          </View>
          <Text style={[styles.text, rtl]}>על המשוב הראשון מקבלים שני משחקים במתנה.</Text>
          <Button title="לכתיבת משוב" variant="soft" big onPress={() => setOpen(true)} />
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={({ pressed }) => [styles.line, pressed && pressedStyle]}>
          <Icon name="starSolid" size={20} />
          <Text style={styles.lineText}>משוב ראשון שווה 2 משחקים במתנה</Text>
        </Pressable>
      )}
      <FeedbackSheet
        visible={open}
        onClose={() => {
          setOpen(false);
          if (sent.current !== null) {
            setGone(true);
            onSent?.(sent.current);
          }
        }}
        onSent={(added) => (sent.current = added)}
        gift
      />
    </>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  stars: { flexDirection: 'row-reverse', justifyContent: 'center', gap: 10 },
  input: { ...fieldStyle, minHeight: 96, padding: 13, fontSize: 16, fontFamily: font.medium, textAlignVertical: 'top' },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.regular },
  done: { alignItems: 'center', gap: 12, paddingTop: 4 },
  doneTitle: { fontSize: 26, fontFamily: font.extraBold, color: colors.text },
  doneText: { fontSize: 16, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  giftBox: { alignSelf: 'stretch', alignItems: 'center', backgroundColor: colors.okSoft, borderWidth: 3, borderColor: colors.ink, borderRadius: 20, paddingVertical: 14, gap: 2 },
  giftBig: { fontSize: 24, fontFamily: font.extraBold, color: colors.green },
  giftSmall: { fontSize: 14, fontFamily: font.bold, color: colors.text },
  text: { fontSize: 16, lineHeight: 24, fontFamily: font.regular, color: colors.muted },
  card: { padding: 16, gap: 12, marginBottom: 14 },
  cardHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  cardTitle: { flex: 1, fontSize: 17, lineHeight: 25, fontFamily: font.bold, color: colors.text },
  dismiss: { position: 'absolute', top: 14, left: 14, zIndex: 1 },
  line: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, borderRadius: 14, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.blueSoft, paddingHorizontal: 12 },
  lineText: { flexShrink: 1, fontSize: 14, fontFamily: font.bold, color: colors.text },
});
