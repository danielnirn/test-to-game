import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { getFeedbackPrompt, setFeedbackPrompt } from '../lib/feedback';
import { store } from '../lib/store';
import { feedbackCharsMissing } from '../lib/types';
import { Button, colors, edge, font, Icon, Mascot, rtl, pressedStyle } from './ui';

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
        <Mascot size={84} />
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
            <Icon name="starSolid" size={40} color={n <= rating ? colors.yellow : colors.border} />
          </Pressable>
        ))}
      </View>
      <TextInput
        style={[styles.input, rtl]}
        value={text}
        onChangeText={setText}
        placeholder="מה אהבתם? מה היה חסר?"
        placeholderTextColor={colors.muted}
        multiline
        maxLength={2000}
      />
      {error && <Text style={[styles.error, rtl]}>{error}</Text>}
      <Button
        title={!rating ? 'בחרו כוכבים כדי לשלוח' : missing ? `כתבו עוד ${missing === 1 ? 'תו אחד' : `${missing} תווים`}` : 'שליחה'}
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <Pressable accessibilityRole="button" accessibilityLabel="סגירה" hitSlop={8} onPress={close} style={({ pressed }) => [styles.close, pressed && pressedStyle]}>
            <Icon name="close" size={18} color={colors.muted} />
          </Pressable>
          {!done && <Text style={styles.sheetTitle}>מה דעתכם על האפליקציה?</Text>}
          {gift && !done && <Text style={styles.sheetGift}>על חוות הדעת הראשונה מקבלים 2 משחקים במתנה</Text>}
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
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * A bright card offering 2 free games for a first feedback. Hides itself once feedback was sent
 * from this device. Opens the feedback sheet. `onSent` runs when the sheet closes after sending,
 * so the screen behind can update without taking the thank-you away.
 */
export function FeedbackGift({ onSent }: { onSent?: (added: number) => void }) {
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);
  const sent = useRef<number | null>(null);
  useEffect(() => {
    getFeedbackPrompt().then((p) => setShow(p !== 'sent'), () => setShow(false));
  }, []);
  if (!show) return null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="קבלו 2 משחקים במתנה על חוות דעת"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.banner, edge(colors.yellowDark, 5), pressed && pressedStyle]}>
        <Icon name="starSolid" size={32} color={colors.yellowInk} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.bannerTitle, rtl]}>קבלו 2 משחקים במתנה</Text>
          <Text style={[styles.bannerText, rtl]}>ספרו לנו מה דעתכם, זה לוקח חצי דקה</Text>
        </View>
        <Icon name="back" size={20} color={colors.yellowInk} />
      </Pressable>
      <FeedbackSheet
        visible={open}
        onClose={() => {
          setOpen(false);
          if (sent.current !== null) {
            setShow(false);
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
  input: { minHeight: 76, borderWidth: 2, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15, fontFamily: font.regular, color: colors.text, backgroundColor: colors.card, textAlignVertical: 'top' },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.regular },
  done: { alignItems: 'center', gap: 12, paddingTop: 4 },
  doneTitle: { fontSize: 26, fontFamily: font.extraBold, color: colors.text },
  doneText: { fontSize: 16, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  giftBox: { alignSelf: 'stretch', alignItems: 'center', backgroundColor: '#E7F8EE', borderRadius: 20, paddingVertical: 14, gap: 2 },
  giftBig: { fontSize: 24, fontFamily: font.extraBold, color: colors.greenDark },
  giftSmall: { fontSize: 14, fontFamily: font.bold, color: colors.greenDark },
  backdrop: { flex: 1, backgroundColor: 'rgba(31,27,22,0.5)', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 600, alignSelf: 'center', backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 26, gap: 14 },
  sheetTitle: { fontSize: 20, fontFamily: font.bold, color: colors.text, textAlign: 'center', paddingHorizontal: 28 },
  sheetGift: { fontSize: 15, fontFamily: font.bold, color: colors.yellowInk, textAlign: 'center', marginTop: -8 },
  close: { position: 'absolute', top: 16, left: 16, zIndex: 1 },
  banner: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, backgroundColor: colors.yellow, borderRadius: 22, padding: 14, marginBottom: 16 },
  bannerTitle: { fontSize: 17, fontFamily: font.bold, color: colors.yellowInk },
  bannerText: { fontSize: 14, fontFamily: font.bold, color: colors.yellowInk },
});
