import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, colors, rtl } from '../components/ui';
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
    <SafeAreaView style={styles.screen}>
      <View style={styles.box}>
        <Text style={styles.logo}>🎮📚</Text>
        <Text style={styles.title}>לומדים במשחק</Text>
        <Text style={[styles.subtitle, rtl]}>
          צלמו את דף ההנחיות למבחן או ספרו מה הילד צריך לתרגל, וקבלו משחקון לימודי מותאם אישית.
        </Text>
        <Button
          title={demoMode ? 'כניסה במצב דמו' : 'התחברות עם Google'}
          onPress={onSignIn}
          disabled={busy}
          style={{ alignSelf: 'stretch', paddingVertical: 14 }}
        />
        {demoMode && (
          <Text style={[styles.note, rtl]}>
            מצב דמו: השרת עדיין לא מוגדר, ולכן הנתונים נשמרים במכשיר בלבד ויצירת משחקון מחזירה משחקון לדוגמה.
          </Text>
        )}
        {error && <Text style={[styles.error, rtl]}>{error}</Text>}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center' },
  box: { padding: 28, alignItems: 'center', gap: 14, maxWidth: 480, width: '100%', alignSelf: 'center' },
  logo: { fontSize: 64 },
  title: { fontSize: 30, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 17, lineHeight: 25, color: colors.muted, textAlign: 'center', marginBottom: 10 },
  note: { fontSize: 13, color: colors.muted, textAlign: 'center' },
  error: { color: colors.danger, fontSize: 14 },
});
