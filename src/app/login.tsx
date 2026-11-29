import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, colors, font, Logo, rtl, shadow } from '../components/ui';
import { useAuth } from '../lib/auth';

const STEPS = [
  { emoji: '📸', label: 'מצלמים או מספרים' },
  { emoji: '✨', label: 'נוצר משחקון' },
  { emoji: '🎮', label: 'לומדים בכיף' },
];

export default function Login() {
  const { signIn, demoMode } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSignIn() {
    setBusy(true);
    setError(null);
    try {
      await signIn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ההתחברות נכשלה');
    } finally {
      setBusy(false);
    }
  }

  return (
    <LinearGradient colors={[colors.bgTop, colors.bg, colors.bgWarm]} style={styles.screen}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.hero}>
          <Text style={[styles.sparkle, { top: 8, left: 36 }]}>✨</Text>
          <Text style={[styles.sparkle, { top: 70, right: 30, fontSize: 18 }]}>⭐</Text>
          <Text style={[styles.sparkle, { bottom: 64, left: 40, fontSize: 22 }]}>✏️</Text>
          <Text style={[styles.sparkle, { bottom: 72, right: 44, fontSize: 22 }]}>📖</Text>
          <Logo size={58} />
          <Text style={styles.tagline}>הופכים את החומר למבחן למשחק</Text>
          <View style={styles.steps}>
            {STEPS.map((s) => (
              <View key={s.label} style={styles.step}>
                <Text style={styles.stepEmoji}>{s.emoji}</Text>
                <Text style={styles.stepLabel}>{s.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.sheet, shadow]}>
          <Text style={styles.hello}>
            <Text style={{ color: colors.orange }}>שלום! </Text>
            מוכנים לשחק וללמוד?
          </Text>
          <Button
            title={demoMode ? 'כניסה במצב דמו' : 'התחברות עם Google'}
            variant="go"
            big
            onPress={onSignIn}
            disabled={busy}
          />
          {demoMode && (
            <Text style={[styles.note, rtl]}>
              מצב דמו: השרת עדיין לא מוגדר, ולכן הנתונים נשמרים במכשיר בלבד ויצירת משחקון מחזירה משחקון לדוגמה.
            </Text>
          )}
          {error && <Text style={[styles.error, rtl]}>{error}</Text>}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  safe: { flex: 1, maxWidth: 520, width: '100%', alignSelf: 'center' },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 10 },
  sparkle: { position: 'absolute', fontSize: 26, opacity: 0.8 },
  tagline: { fontSize: 17, fontFamily: font.medium, color: colors.muted, textAlign: 'center', marginTop: 4 },
  steps: { flexDirection: 'row-reverse', gap: 10, marginTop: 22 },
  step: { flex: 1, backgroundColor: 'rgba(255,255,255,0.75)', borderRadius: 18, paddingVertical: 14, paddingHorizontal: 6, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.border },
  stepEmoji: { fontSize: 28 },
  stepLabel: { fontSize: 13, fontFamily: font.medium, color: colors.text, textAlign: 'center' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 30, borderTopRightRadius: 30, borderRadius: 30, margin: 14, padding: 22, gap: 14 },
  hello: { fontSize: 19, fontFamily: font.bold, color: colors.text, textAlign: 'center' },
  note: { fontSize: 13, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.regular, textAlign: 'center' },
});
