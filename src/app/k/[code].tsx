import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GamePlayer } from '../../components/GamePlayer';
import { Button, colors, font, Hero, rtl } from '../../components/ui';
import { gameSky, journey, worldSurface } from '../../components/worlds';
import { ltrMath } from '../../lib/bidi';
import { Answer } from '../../lib/report';
import { Score } from '../../lib/scores';
import { store } from '../../lib/store';
import { Test } from '../../lib/types';
import { useLogView } from '../../lib/visits';

const NAME_KEY = 'ttg.player';

/** The child's screen, opened from a link the parent sent: type a name and play. No sign-in. */
export default function KidPlay() {
  useLogView('kid');
  const { code } = useLocalSearchParams<{ code: string }>();
  const [test, setTest] = useState<Test | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('');
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    store
      .getTestByCode(code)
      .then((t) => (t?.html ? setTest(t) : setFailed(true)))
      .catch(() => setFailed(true));
    AsyncStorage.getItem(NAME_KEY).then((saved) => saved && setName(saved), () => {});
  }, [code]);

  const onScore = useCallback(
    (score: Score, answers: Answer[]) => {
      // The game is the child's; a failed save should never interrupt it.
      store.submitAttempt(code, name, score, answers).catch(() => {});
    },
    [code, name],
  );

  function start() {
    AsyncStorage.setItem(NAME_KEY, name.trim()).catch(() => {});
    setPlaying(true);
  }

  const look = worldSurface(test);
  const where = test ? journey(test) : '';

  if (playing && test?.html) {
    const sky = gameSky(test);
    return (
      <SafeAreaView style={[styles.game, { backgroundColor: sky.bg }]} edges={['top']}>
        <StatusBar style={sky.dark ? 'light' : 'dark'} />
        <GamePlayer html={test.html} playerName={name} onScore={onScore} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.game, { backgroundColor: look.bg }]}>
      <StatusBar style={look.dark ? 'light' : 'dark'} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
          {failed ? (
            <Text style={[styles.text, rtl, { color: look.soft }]}>לא מצאנו את המשחק הזה. בקשו מההורה לשלוח קישור חדש.</Text>
          ) : !test ? (
            <ActivityIndicator size="large" color={colors.blue} />
          ) : (
            <View style={styles.form}>
              <Hero image="mascot" size={168} />
              {!!where && <Text style={[styles.where, { color: look.ink }]}>{where}</Text>}
              <Text accessibilityRole="header" style={[styles.title, { color: look.ink }]}>
                {ltrMath(test.title)}
              </Text>
              <Text style={[styles.text, { color: look.soft }]}>איך קוראים לך?</Text>
              <TextInput
                style={[styles.input, rtl]}
                value={name}
                onChangeText={setName}
                accessibilityLabel="השם שלי"
                placeholder="השם שלי"
                placeholderTextColor={colors.muted}
                maxLength={40}
                onSubmitEditing={() => name.trim() && start()}
              />
              <Button title="מתחילים" icon="play" variant="create" big disabled={!name.trim()} onPress={start} />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  game: { flex: 1 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 18 },
  form: { width: '100%', maxWidth: 420, gap: 12 },
  where: { fontSize: 16, lineHeight: 24, fontFamily: font.bold, textAlign: 'center' },
  title: { fontSize: 28, lineHeight: 35, letterSpacing: -0.6, fontFamily: font.black, textAlign: 'center', writingDirection: 'rtl' },
  text: { fontSize: 16, lineHeight: 24, fontFamily: font.regular, textAlign: 'center' },
  input: { borderWidth: 1.5, borderColor: '#D5CFC6', borderRadius: 15, paddingHorizontal: 14, height: 50, fontSize: 16, fontFamily: font.regular, backgroundColor: colors.card, color: colors.text },
});
