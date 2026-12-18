import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { Background, Button, colors, font, Hero, IconButton, rtl, ScreenHeader } from '../components/ui';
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
      <ScreenHeader title="סיסמה חדשה">
        <IconButton icon="close" label="סגירה" onPress={() => router.replace('/')} />
      </ScreenHeader>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Hero image={done ? 'winning' : 'writing'} size={136} />
          <Text style={styles.title}>{done ? 'הסיסמה עודכנה' : 'בוחרים סיסמה חדשה'}</Text>
          {done ? (
            <Button title="להמשיך לאפליקציה" variant="primary" big onPress={() => router.replace('/')} />
          ) : (
            <>
              <Text style={styles.text}>הסיסמה צריכה לכלול לפחות 6 תווים.</Text>
              <TextInput
                style={[styles.input, rtl]}
                value={password}
                onChangeText={setPassword}
                placeholder="סיסמה חדשה"
                placeholderTextColor={colors.muted}
                secureTextEntry
                autoComplete="new-password"
                onSubmitEditing={save}
              />
              <Button title="שמירה" variant="primary" big onPress={save} disabled={busy || !password} />
            </>
          )}
          {error && <Text style={styles.error}>{error}</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
    </Background>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', width: '100%', maxWidth: 520, alignSelf: 'center', padding: 18, paddingBottom: 60, gap: 12 },
  title: { fontSize: 21, lineHeight: 28, fontFamily: font.bold, color: colors.text, textAlign: 'center' },
  text: { fontSize: 16, lineHeight: 24, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  input: { borderWidth: 1.5, borderColor: '#D5CFC6', borderRadius: 15, paddingHorizontal: 14, height: 50, fontSize: 16, fontFamily: font.regular, color: colors.text, backgroundColor: colors.card },
  error: { color: colors.danger, fontSize: 14, fontFamily: font.medium, textAlign: 'center' },
});
