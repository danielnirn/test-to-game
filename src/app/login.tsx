import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fieldStyle, Button, colors, font, Hero, LinkButton, rtl } from '../components/ui';
import { useAuth } from '../lib/auth';
import { store } from '../lib/store';
import { useLogView } from '../lib/visits';

export default function Login() {
  useLogView('login');
  const { user, signIn, signInWithEmail, resetPassword, demoMode } = useAuth();
  const router = useRouter();
  /** A guest signing up keeps their games, and chooses a password only after confirming the address. */
  const guest = !!user?.guest;

  const { top, bottom } = useSafeAreaInsets();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** The email form, for parents who would rather not use Google; `isNew` switches it to creating an account. */
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  /** Guests start on creating an account, unless they tapped "already have an account". */
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const [isNew, setIsNew] = useState(guest && mode !== 'login');
  const noPassword = guest && isNew;
  /** A guest's games stay behind when they log in to an account they already have, so say so before they do. */
  const [hasGames, setHasGames] = useState(false);
  useEffect(() => {
    if (guest) store.listMine().then((games) => setHasGames(games.length > 0), () => {});
  }, [guest]);

  /** The keyboard takes half the screen, so while typing the form moves up to the top of what is left. */
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const sheetY = useRef(0);
  const formY = useRef(0);
  const [typing, setTyping] = useState(false);
  const showForm = () => scroll.current?.scrollTo({ y: Math.max(0, sheetY.current + formY.current - top - 8), animated: true });
  const typingProps = { onFocus: () => setTyping(true), onBlur: () => setTyping(false) };

  /** Which email we just sent: the sign-up confirmation, or the link for choosing a new password. */
  const [sent, setSent] = useState<string | null>(null);

  async function run(action: () => Promise<'check-email' | void>) {
    setBusy(true);
    setError(null);
    setSent(null);
    try {
      if ((await action()) === 'check-email') {
        setSent(noPassword
          ? `שלחנו מייל ל-${email.trim()}. לחצו על הקישור שבו ובחרו סיסמה. המשחקים שלכם יישמרו בחשבון.`
          : `שלחנו מייל ל-${email.trim()}. לחצו על הקישור שבו כדי להפעיל את החשבון, ואז תיכנסו אוטומטית.`);
      }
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
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
    {/* The list gets shorter when the keyboard opens, on every platform, so that is when the form moves. */}
    <ScrollView ref={scroll} style={styles.screen} onLayout={() => typing && showForm()} contentContainerStyle={{ paddingBottom: 26 + bottom }} bounces={false} keyboardShouldPersistTaps="handled">
      <StatusBar style={typing ? 'dark' : 'light'} />
      <View style={[styles.hero, { paddingTop: 26 + top }]}>
        <View style={styles.wide}>
          <Text style={styles.tagline}>משחקי לימוד בעברית</Text>
          <Text accessibilityRole="header" style={styles.logo}>
            הצילו, <Text style={{ color: colors.yellow }}>מבחן!</Text>
          </Text>
          <Hero image="sending" size={164} />
        </View>
      </View>

      <View style={[styles.wide, styles.sheet]} onLayout={(e) => { sheetY.current = e.nativeEvent.layout.y; }}>
        <Text style={styles.hello}>{guest ? (isNew ? 'הרשמה בחינם' : 'כניסה לחשבון') : 'מדף עבודה למשחק'}</Text>
        <Text style={styles.pitch}>
          {guest ? (isNew ? 'המשחקים שיצרתם נשמרים בחשבון, ומקבלים עוד 4 משחקים בחינם. כבר יש לכם חשבון? אפשר להיכנס אליו כאן.' : 'נכנסים לחשבון שכבר יש לכם, עם Google או עם מייל וסיסמה.') : 'מצלמים דף או כותבים נושא, וחכמון מכין משחק תרגול עם דוח תוצאות להורים.'}
        </Text>
        {guest && hasGames && (
          <Text style={isNew ? styles.note : styles.warning}>
            {isNew
              ? 'אם כבר יש חשבון עם ה-Google שלכם, תיכנסו אליו והמשחק שיצרתם לא יעבור.'
              : 'שימו לב: המשחק שיצרתם כאורחים לא יעבור לחשבון הקיים. כדי לשמור אותו, הירשמו עם מייל חדש.'}
          </Text>
        )}
        <Button
          title={demoMode ? 'כניסה במצב דמו' : 'כניסה עם Google'}
          icon={demoMode ? undefined : 'google'}
          variant="create"
          big
          onPress={() => run(signIn)}
          disabled={busy}
        />
        {demoMode ? (
          <Text style={styles.note}>מצב דמו: השרת עדיין לא מוגדר, ולכן הנתונים נשמרים במכשיר בלבד ויצירת משחקון מחזירה משחקון לדוגמה.</Text>
        ) : (
          <>
            <Text style={styles.or} onLayout={(e) => { formY.current = e.nativeEvent.layout.y; }}>או עם מייל וסיסמה</Text>
            <TextInput
              style={[styles.input, rtl]}
              {...typingProps}
              value={email}
              onChangeText={setEmail}
              placeholder="מייל"
              placeholderTextColor={colors.fieldMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
            {!noPassword && <TextInput
              style={[styles.input, rtl]}
              {...typingProps}
              value={password}
              onChangeText={setPassword}
              placeholder={isNew ? 'סיסמה חדשה (לפחות 6 תווים)' : 'סיסמה'}
              placeholderTextColor={colors.fieldMuted}
              secureTextEntry
              autoComplete={isNew ? 'new-password' : 'current-password'}
              onSubmitEditing={() => run(() => signInWithEmail(email, password, isNew))}
            />}
            <Button
              title={isNew ? 'יצירת חשבון' : 'כניסה'}
              variant="primary"
              big
              onPress={() => run(() => signInWithEmail(email, password, isNew))}
              disabled={busy || !email.trim() || (!password && !noPassword)}
            />
            <View style={styles.links}>
              {!isNew && <LinkButton title="שכחתי סיסמה" onPress={() => !busy && forgot()} />}
              <LinkButton title={isNew ? 'כבר יש לכם חשבון? כניסה' : 'הרשמה עם מייל'} onPress={() => (setIsNew(!isNew), setError(null))} />
            </View>
          </>
        )}
        {sent && <Text style={styles.sent}>{sent}</Text>}
        {error && <Text style={styles.error}>{error}</Text>}
        <View style={styles.links}>
          <LinkButton title="מדיניות פרטיות" onPress={() => router.push('/privacy')} />
          <LinkButton title="עזרה ויצירת קשר" onPress={() => router.push('/support')} />
        </View>
        {guest && <LinkButton title="חזרה לאפליקציה" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgTop },
  wide: { width: '100%', maxWidth: 520, alignSelf: 'center' },
  hero: { backgroundColor: '#241063', borderBottomLeftRadius: 32, borderBottomRightRadius: 32, borderWidth: 3, borderTopWidth: 0, borderColor: colors.ink, paddingHorizontal: 16, paddingBottom: 18 },
  tagline: { fontSize: 14, fontFamily: font.regular, color: '#E5DCFF', textAlign: 'center' },
  logo: { fontSize: 39, lineHeight: 50, letterSpacing: -0.7, fontFamily: font.black, color: '#fff', textAlign: 'center', writingDirection: 'rtl', marginVertical: 14, transform: [{ rotate: '-3deg' }], textShadowColor: '#100B31', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 1 },
  sheet: { paddingHorizontal: 18, paddingTop: 16, gap: 12 },
  hello: { fontSize: 21, lineHeight: 28, fontFamily: font.bold, color: colors.text, textAlign: 'center', writingDirection: 'rtl' },
  pitch: { fontSize: 16, lineHeight: 24, fontFamily: font.regular, color: colors.muted, textAlign: 'center', writingDirection: 'rtl' },
  links: { flexDirection: 'row-reverse', justifyContent: 'center', gap: 18 },
  note: { fontSize: 13, lineHeight: 19, fontFamily: font.regular, color: colors.muted, textAlign: 'center', writingDirection: 'rtl' },
  or: { fontSize: 14, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  input: { ...fieldStyle, paddingHorizontal: 14, height: 52, fontSize: 16, fontFamily: font.medium },
  sent: { fontSize: 15, lineHeight: 22, fontFamily: font.medium, color: colors.text, textAlign: 'center', backgroundColor: colors.okSoft, borderWidth: 3, borderColor: colors.ink, borderRadius: 14, padding: 12 },
  warning: { fontSize: 15, lineHeight: 22, fontFamily: font.medium, color: colors.ink, textAlign: 'center', writingDirection: 'rtl', backgroundColor: '#FFE9A8', borderWidth: 3, borderColor: colors.ink, borderRadius: 14, padding: 12 },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.medium, textAlign: 'center' },
});
