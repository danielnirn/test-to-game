import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Background, Button, cardStyle, colors, font, images, rtl } from '../components/ui';
import { useAuth } from '../lib/auth';

export default function Login() {
  const { signIn, signInWithEmail, signUpWithEmail, demoMode } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<{ text: string; ok?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'ההתחברות נכשלה' });
    } finally {
      setBusy(false);
    }
  }

  function submit() {
    if (!email.trim() || !password) return setMessage({ text: 'מלאו אימייל וסיסמה' });
    run(async () => {
      if (mode === 'login') return signInWithEmail(email, password);
      const result = await signUpWithEmail(email, password);
      if (result === 'confirm') {
        setMode('login');
        setMessage({ text: 'שלחנו אליכם אימייל לאישור. אחרי האישור אפשר להתחבר.', ok: true });
      }
    });
  }

  return (
    <Background>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.hero}>
              <Image source={images.logo} style={styles.logo} resizeMode="contain" accessibilityLabel="הצילו, מבחן!" />
              <Image source={images.family} style={styles.family} resizeMode="contain" />
            </View>

            <View style={[cardStyle, styles.sheet]}>
              <Text style={styles.hello}>
                <Text style={{ color: colors.orange }}>שלום! </Text>
                מוכנים לשחק וללמוד?
              </Text>

              {demoMode ? (
                <>
                  <Button title="כניסה במצב דמו" variant="go" big onPress={() => run(signIn)} disabled={busy} />
                  <Text style={styles.note}>
                    מצב דמו: השרת עדיין לא מוגדר, ולכן הנתונים נשמרים במכשיר בלבד ויצירת משחקון מחזירה משחקון לדוגמה.
                  </Text>
                </>
              ) : (
                <>
                  <View style={styles.field}>
                    <TextInput
                      style={[styles.input, rtl]}
                      value={email}
                      onChangeText={setEmail}
                      placeholder="אימייל"
                      placeholderTextColor={colors.muted}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                    />
                    <Text style={styles.fieldIcon}>✉️</Text>
                  </View>
                  <View style={styles.field}>
                    <TextInput
                      style={[styles.input, rtl]}
                      value={password}
                      onChangeText={setPassword}
                      placeholder="סיסמה"
                      placeholderTextColor={colors.muted}
                      secureTextEntry
                      autoCapitalize="none"
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      onSubmitEditing={submit}
                    />
                    <Text style={styles.fieldIcon}>🔒</Text>
                  </View>
                  <Button title={mode === 'login' ? 'להתחברות' : 'להרשמה'} variant="go" big onPress={submit} disabled={busy} />
                  <Button title="התחברות עם Google" variant="soft" big onPress={() => run(signIn)} disabled={busy} />
                  <Pressable onPress={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage(null); }}>
                    <Text style={styles.switch}>
                      {mode === 'login' ? 'עוד לא רשומים? ' : 'כבר רשומים? '}
                      <Text style={styles.link}>{mode === 'login' ? 'הרשמו כאן' : 'התחברו כאן'}</Text>
                    </Text>
                  </Pressable>
                </>
              )}
              {message && <Text style={[styles.message, message.ok && { color: colors.green }]}>{message.text}</Text>}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Background>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, maxWidth: 520, width: '100%', alignSelf: 'center', paddingBottom: 16 },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 8, minHeight: 300 },
  logo: { width: 230, height: 190 },
  family: { width: 250, height: 200, marginTop: -6 },
  sheet: { marginHorizontal: 14, padding: 20, gap: 12 },
  hello: { fontSize: 19, fontFamily: font.bold, color: colors.text, textAlign: 'center', marginBottom: 2 },
  field: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 9999, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 16, height: 50 },
  input: { flex: 1, height: 48, fontSize: 16, fontFamily: font.regular, color: colors.text },
  fieldIcon: { fontSize: 18, marginLeft: 8 },
  switch: { fontSize: 15, fontFamily: font.regular, color: colors.text, textAlign: 'center', marginTop: 2 },
  link: { fontFamily: font.bold, color: colors.blue, textDecorationLine: 'underline' },
  note: { fontSize: 13, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  message: { color: colors.danger, fontSize: 14, fontFamily: font.medium, textAlign: 'center' },
});
