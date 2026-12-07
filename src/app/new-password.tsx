import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Background, Button, cardStyle, colors, font, Mascot, rtl } from '../components/ui';
import { useAuth } from '../lib/auth';

/** Where the "forgot password" email lands: the link has signed the parent in, and they choose a new password. */
export default function NewPassword() {
  const router = useRouter();
  const { setNewPassword } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await setNewPassword(password);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'שמירת הסיסמה נכשלה');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Background>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.content}>
          <Mascot size={110} />
          <Text style={styles.title}>{done ? 'הסיסמה עודכנה' : 'בחירת סיסמה חדשה'}</Text>
          <View style={[cardStyle, styles.card]}>
            {done ? (
              <Button title="להמשיך לאפליקציה" variant="primary" onPress={() => router.replace('/')} />
            ) : (
              <>
                <TextInput
                  style={[styles.input, rtl]}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="סיסמה חדשה (לפחות 6 תווים)"
                  placeholderTextColor={colors.muted}
                  secureTextEntry
                  autoComplete="new-password"
                  onSubmitEditing={save}
                />
                <Button title="שמירה" variant="primary" onPress={save} disabled={busy || !password} />
              </>
            )}
            {error && <Text style={styles.error}>{error}</Text>}
          </View>
        </View>
      </SafeAreaView>
    </Background>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', padding: 20, paddingTop: 40, alignItems: 'center', gap: 8 },
  title: { fontSize: 26, fontFamily: font.extraBold, color: colors.text, marginBottom: 8 },
  card: { alignSelf: 'stretch', padding: 18, gap: 14 },
  input: { borderWidth: 2, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, fontFamily: font.regular, color: colors.text, backgroundColor: colors.card },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.medium, textAlign: 'center' },
});
