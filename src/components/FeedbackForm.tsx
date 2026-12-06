import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { store } from '../lib/store';
import { Button, colors, font, Icon, rtl } from './ui';

/** 1-5 stars and optional words, sent to the app owner. `onSent` gets the games it added: 2 for the first one. */
export function FeedbackForm({ onSent }: { onSent: (added: number) => void }) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      onSent(await store.sendFeedback(rating, text));
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'שליחת חוות הדעת נכשלה');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.form}>
      <Text style={[styles.gift, rtl]}>🎁 על חוות הדעת הראשונה מקבלים עוד 2 משחקים במתנה</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} כוכבים`} hitSlop={6} onPress={() => setRating(n)}>
            <Icon name="starSolid" size={36} color={n <= rating ? colors.yellow : colors.border} />
          </Pressable>
        ))}
      </View>
      <TextInput
        style={[styles.input, rtl]}
        value={text}
        onChangeText={setText}
        placeholder="מה אהבתם? מה היה חסר? (לא חובה)"
        placeholderTextColor={colors.muted}
        multiline
        maxLength={2000}
      />
      {error && <Text style={[styles.error, rtl]}>{error}</Text>}
      <Button title="שליחה" variant="primary" disabled={!rating || busy} onPress={send} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  gift: { fontSize: 15, fontFamily: font.bold, color: colors.text, textAlign: 'center' },
  stars: { flexDirection: 'row-reverse', justifyContent: 'center', gap: 8 },
  input: { minHeight: 76, borderWidth: 2, borderColor: colors.border, borderRadius: 14, padding: 12, fontSize: 15, fontFamily: font.regular, color: colors.text, backgroundColor: colors.card, textAlignVertical: 'top' },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.regular },
});
