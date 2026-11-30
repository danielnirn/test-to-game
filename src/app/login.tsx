import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Background, Button, cardStyle, colors, font, images } from '../components/ui';
import { useAuth } from '../lib/auth';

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
    <Background>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.hero}>
            <Image source={images.logo} style={styles.logo} resizeMode="contain" accessibilityLabel="הצילו, מבחן!" />
            <Image source={images.family} style={styles.family} resizeMode="contain" />
          </View>

          <View style={[cardStyle, styles.sheet]}>
            <Text style={styles.hello}>
              <Text style={{ color: colors.orange }}>שלום! </Text>
              מוכנים לשחק וללמוד?
            </Text>
            <Text style={styles.pitch}>הופכים חומר למבחן, או כל נושא שרוצים לחזק אצל הילד, למשחק לימודי.</Text>
            <Button
              title={demoMode ? 'כניסה במצב דמו' : 'התחברות עם Google'}
              variant="go"
              big
              onPress={onSignIn}
              disabled={busy}
            />
            <Text style={styles.note}>
              {demoMode
                ? 'מצב דמו: השרת עדיין לא מוגדר, ולכן הנתונים נשמרים במכשיר בלבד ויצירת משחקון מחזירה משחקון לדוגמה.'
                : 'הכניסה עם חשבון Google בלבד, בלי סיסמה נוספת לזכור.'}
            </Text>
            {error && <Text style={styles.error}>{error}</Text>}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Background>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, maxWidth: 520, width: '100%', alignSelf: 'center', paddingBottom: 16 },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 8, minHeight: 340 },
  logo: { width: 250, height: 206 },
  family: { width: 280, height: 224, marginTop: -6 },
  sheet: { marginHorizontal: 14, padding: 22, gap: 14 },
  hello: { fontSize: 19, fontFamily: font.bold, color: colors.text, textAlign: 'center' },
  pitch: { fontSize: 15, lineHeight: 22, fontFamily: font.regular, color: colors.text, textAlign: 'center' },
  note: { fontSize: 13, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.medium, textAlign: 'center' },
});
