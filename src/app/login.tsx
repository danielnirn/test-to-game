import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, colors, font, Mascot } from '../components/ui';
import { useAuth } from '../lib/auth';

/** Little stars scattered over the purple sky: [left %, top px, size, yellow]. */
const STARS: [number, number, number, boolean][] = [
  [15, 90, 6, true], [85, 70, 8, true], [77, 190, 5, false], [10, 250, 5, false], [90, 320, 6, true], [14, 160, 9, true],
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
    <View style={styles.screen}>
      {STARS.map(([left, top, size, yellow], i) => (
        <View key={i} style={[styles.star, { left: `${left}%`, top, width: size, height: size, backgroundColor: yellow ? '#FFE08A' : '#fff' }]} />
      ))}
      <View style={[styles.hill, styles.hillBack]} />
      <View style={[styles.hill, styles.hillFront]} />
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.hero}>
            <View style={styles.pill}>
              <Text style={styles.pillText}>משחקי לימוד לילדים · בעברית</Text>
            </View>
            <Text style={styles.logoTop}>הצילו</Text>
            <Text style={styles.logoBottom}>מבחן!</Text>
            <Mascot size={170} />
          </View>

          <View style={styles.sheet}>
            <Text style={styles.hello}>מבחן בבית? הופכים אותו להרפתקה.</Text>
            <Text style={styles.pitch}>מצלמים דף עבודה או כותבים נושא. תוך דקה או שתיים הילד יוצא למסע, צובר כוכבים ולומד, ואתם רואים איפה כדאי לחזק.</Text>
            <Button
              title={demoMode ? 'כניסה במצב דמו' : 'כניסה עם Google'}
              icon={demoMode ? undefined : 'google'}
              variant="create"
              big
              onPress={onSignIn}
              disabled={busy}
              style={{ marginTop: 6 }}
            />
            <Text style={styles.note}>
              {demoMode
                ? 'מצב דמו: השרת עדיין לא מוגדר, ולכן הנתונים נשמרים במכשיר בלבד ויצירת משחקון מחזירה משחקון לדוגמה.'
                : 'בלי סיסמה נוספת לזכור.'}
            </Text>
            {error && <Text style={styles.error}>{error}</Text>}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const SHADOW_INK = { textShadowColor: '#1E1B4B', textShadowOffset: { width: 0, height: 6 }, textShadowRadius: 0 };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#5B3DF5', overflow: 'hidden' },
  star: { position: 'absolute', borderRadius: 9999 },
  hill: { position: 'absolute', width: '160%', left: '-30%', height: 600, borderRadius: 9999 },
  hillBack: { top: 470, backgroundColor: '#7E64FF', transform: [{ rotate: '-4deg' }] },
  hillFront: { top: 540, backgroundColor: '#2BC46B', transform: [{ rotate: '3deg' }] },
  scroll: { flexGrow: 1, maxWidth: 520, width: '100%', alignSelf: 'center', justifyContent: 'space-between' },
  hero: { alignItems: 'center', paddingTop: 40, gap: 4 },
  pill: { backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 9999, paddingHorizontal: 14, paddingVertical: 6 },
  pillText: { color: '#fff', fontSize: 14, fontFamily: font.bold },
  logoTop: { fontSize: 68, lineHeight: 74, fontFamily: font.black, color: '#fff', marginTop: 14, ...SHADOW_INK },
  logoBottom: { fontSize: 80, lineHeight: 88, fontFamily: font.black, color: colors.yellow, transform: [{ rotate: '-3deg' }], ...SHADOW_INK },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 26, gap: 14, marginTop: 16 },
  hello: { fontSize: 26, lineHeight: 32, fontFamily: font.black, color: colors.text, textAlign: 'right', writingDirection: 'rtl' },
  pitch: { fontSize: 16, lineHeight: 24, fontFamily: font.regular, color: colors.muted, textAlign: 'right', writingDirection: 'rtl' },
  note: { fontSize: 13, lineHeight: 19, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.medium, textAlign: 'center' },
});
