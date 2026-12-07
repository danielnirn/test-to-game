import * as AppleAuthentication from 'expo-apple-authentication';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, ScrollViewInstance, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, colors, font, Mascot, rtl } from '../components/ui';
import { appleSignInAvailable } from '../lib/appleSignIn';
import { useAuth } from '../lib/auth';

/** Little stars scattered over the purple sky: [left %, top px, size, yellow]. */
const STARS: [number, number, number, boolean][] = [
  [15, 90, 6, true], [85, 70, 8, true], [77, 190, 5, false], [10, 250, 5, false], [90, 320, 6, true], [14, 160, 9, true],
];

export default function Login() {
  const router = useRouter();
  const { signIn, signInWithApple, signInWithEmail, resetPassword, demoMode } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Sign in with Apple: offered on iPhone and iPad, next to Google, as the App Store requires. */
  const [apple, setApple] = useState(false);
  useEffect(() => {
    if (!demoMode) appleSignInAvailable().then(setApple);
  }, [demoMode]);
  /** The email form sits at the bottom of the page: once the keyboard opens, bring it up above the keyboard. */
  const scroll = useRef<ScrollViewInstance>(null);
  const showForm = () => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 250);
  /** The email form, for parents who would rather not use Google; `isNew` switches it to creating an account. */
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isNew, setIsNew] = useState(false);

  /** Which email we just sent: the sign-up confirmation, or the link for choosing a new password. */
  const [sent, setSent] = useState<string | null>(null);

  async function run(action: () => Promise<'check-email' | void>) {
    setBusy(true);
    setError(null);
    setSent(null);
    try {
      if ((await action()) === 'check-email') setSent(`שלחנו מייל ל-${email.trim()}. לחצו על הקישור שבו כדי להפעיל את החשבון, ואז תיכנסו אוטומטית.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ההתחברות נכשלה');
    } finally {
      setBusy(false);
    }
  }

  function forgot() {
    if (!email.trim()) return setError('כתבו למעלה את המייל שלכם, ונשלח אליו קישור לבחירת סיסמה חדשה');
    run(async () => {
      await resetPassword(email);
      setSent(`אם יש חשבון עם ${email.trim()}, שלחנו אליו קישור לבחירת סיסמה חדשה.`);
    });
  }

  return (
    <View style={styles.screen}>
      {STARS.map(([left, top, size, yellow], i) => (
        <View key={i} style={[styles.star, { left: `${left}%`, top, width: size, height: size, backgroundColor: yellow ? '#FFE08A' : '#fff' }]} />
      ))}
      {/* The hills reach past the screen; clipping them in their own layer keeps the page from scrolling to them. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
        <View style={[styles.hill, styles.hillBack]} />
        <View style={[styles.hill, styles.hillFront]} />
      </View>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView ref={scroll} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.hero}>
              <View style={styles.pill}>
                <Text style={styles.pillText}>משחקי לימוד לילדים · בעברית</Text>
              </View>
              <Text style={styles.logoTop}>הצילו</Text>
              <Text style={styles.logoBottom}>מבחן!</Text>
              <Mascot size={170} />
            </View>

            <View style={styles.sheet}>
              <Text style={styles.hello}>דף עבודה? הופכים אותו למשחק.</Text>
              <Text style={styles.pitch}>לפני מבחן, לחיזוק נושא או סתם לתרגל בכיף: מצלמים דף עבודה או כותבים נושא, ותוך דקה או שתיים הילד יוצא למסע, צובר כוכבים ולומד. ואתם רואים איפה כדאי לחזק.</Text>
              {apple && (
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                  buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                  cornerRadius={16}
                  style={[styles.apple, busy && { opacity: 0.5 }]}
                  onPress={() => !busy && run(signInWithApple)}
                />
              )}
              <Button
                title={demoMode ? 'כניסה במצב דמו' : 'כניסה עם Google'}
                icon={demoMode ? undefined : 'google'}
                variant="create"
                big
                onPress={() => run(signIn)}
                disabled={busy}
                style={{ marginTop: 6 }}
              />
              {demoMode ? (
                <Text style={styles.note}>מצב דמו: השרת עדיין לא מוגדר, ולכן הנתונים נשמרים במכשיר בלבד ויצירת משחקון מחזירה משחקון לדוגמה.</Text>
              ) : (
                <>
                  <Text style={styles.or}>או עם מייל וסיסמה</Text>
                  <TextInput
                    style={[styles.input, rtl]}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="מייל"
                    placeholderTextColor={colors.muted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    onFocus={showForm}
                  />
                  <TextInput
                    style={[styles.input, rtl]}
                    value={password}
                    onChangeText={setPassword}
                    placeholder={isNew ? 'סיסמה חדשה (לפחות 6 תווים)' : 'סיסמה'}
                    placeholderTextColor={colors.muted}
                    secureTextEntry
                    autoComplete={isNew ? 'new-password' : 'current-password'}
                    onFocus={showForm}
                    onSubmitEditing={() => run(() => signInWithEmail(email, password, isNew))}
                  />
                  <Button
                    title={isNew ? 'יצירת חשבון' : 'כניסה'}
                    variant="primary"
                    onPress={() => run(() => signInWithEmail(email, password, isNew))}
                    disabled={busy || !email.trim() || !password}
                  />
                  {!isNew && (
                    <Pressable accessibilityRole="button" onPress={forgot} disabled={busy}>
                      <Text style={styles.forgot}>שכחתי סיסמה</Text>
                    </Pressable>
                  )}
                  <Pressable accessibilityRole="button" onPress={() => (setIsNew(!isNew), setError(null))}>
                    <Text style={styles.switch}>{isNew ? 'כבר יש לכם חשבון? כניסה' : 'אין לכם חשבון? הרשמה עם מייל'}</Text>
                  </Pressable>
                </>
              )}
              {sent && <Text style={styles.sent}>{sent}</Text>}
              {error && <Text style={styles.error}>{error}</Text>}
              <View style={styles.footer}>
                <Pressable accessibilityRole="link" onPress={() => router.push('/privacy')}>
                  <Text style={styles.forgot}>מדיניות פרטיות</Text>
                </Pressable>
                <Pressable accessibilityRole="link" onPress={() => router.push('/support')}>
                  <Text style={styles.forgot}>עזרה ויצירת קשר</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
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
  apple: { width: '100%', height: 58, marginTop: 6 },
  footer: { flexDirection: 'row-reverse', justifyContent: 'center', gap: 20 },
  note: { fontSize: 13, lineHeight: 19, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  or: { fontSize: 14, fontFamily: font.bold, color: colors.muted, textAlign: 'center', marginTop: 4 },
  input: { borderWidth: 2, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, fontFamily: font.regular, color: colors.text, backgroundColor: colors.card },
  forgot: { fontSize: 14, fontFamily: font.medium, color: colors.muted, textAlign: 'center', textDecorationLine: 'underline' },
  switch: { fontSize: 15, fontFamily: font.bold, color: colors.blue, textAlign: 'center' },
  sent: { fontSize: 15, lineHeight: 22, fontFamily: font.medium, color: colors.text, textAlign: 'center', backgroundColor: '#E7F8EE', borderRadius: 14, padding: 12 },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.medium, textAlign: 'center' },
});
