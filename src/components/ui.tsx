import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';

import { Subject, SUBJECT_LABELS, Test } from '../lib/types';

export const APP_NAME = 'הצילו מבחן!';

/** Soft, pastel palette: calm sky background, gentle green for "go", warm orange as accent. */
export const colors = {
  bg: '#F4F9FF',
  bgTop: '#DDEEFF',
  bgWarm: '#FFF7EC',
  card: '#FFFFFF',
  primary: '#5B9DEB',
  primarySoft: '#E7F1FD',
  green: '#5BBF8A',
  greenSoft: '#E3F6EB',
  orange: '#F4A353',
  orangeSoft: '#FFF0DE',
  purpleSoft: '#EEEAFC',
  yellowSoft: '#FFF6D6',
  text: '#27405A',
  muted: '#7C8DA4',
  border: '#E0EBF6',
  danger: '#D96A6A',
  dangerSoft: '#FCEBEB',
};

export const font = {
  regular: 'Rubik_400Regular',
  medium: 'Rubik_500Medium',
  bold: 'Rubik_700Bold',
  extraBold: 'Rubik_800ExtraBold',
};

/** All text in the app is Hebrew: right-aligned, right-to-left. */
export const rtl: TextStyle = { textAlign: 'right', writingDirection: 'rtl' };

export const shadow: ViewStyle = {
  shadowColor: '#5B7FA6',
  shadowOpacity: 0.12,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};

const SUBJECT_STYLE: Record<Subject, { tint: string; emoji: string }> = {
  math: { tint: colors.primarySoft, emoji: '🧮' },
  language: { tint: colors.orangeSoft, emoji: '✏️' },
  english: { tint: colors.purpleSoft, emoji: '🔤' },
  reading: { tint: colors.greenSoft, emoji: '📖' },
  other: { tint: colors.yellowSoft, emoji: '⭐' },
};

type Variant = 'primary' | 'go' | 'soft' | 'danger';

const VARIANTS: Record<Variant, { bg: string; fg: string }> = {
  primary: { bg: colors.primary, fg: '#fff' },
  go: { bg: colors.green, fg: '#fff' },
  soft: { bg: colors.primarySoft, fg: colors.primary },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  big,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  big?: boolean;
  style?: ViewStyle;
}) {
  const v = VARIANTS[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        big && styles.buttonBig,
        { backgroundColor: v.bg },
        (variant === 'primary' || variant === 'go') && shadow,
        (pressed || disabled) && { opacity: 0.6 },
        style,
      ]}>
      <Text style={[styles.buttonText, big && { fontSize: 18 }, { color: v.fg }]}>{title}</Text>
    </Pressable>
  );
}

/** The app's book mascot, shown next to the assistant's messages. */
export function Mascot({ size = 40 }: { size?: number }) {
  return (
    <View style={[styles.mascot, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={{ fontSize: size * 0.55 }}>📘</Text>
    </View>
  );
}

/** Two-tone wordmark for the app name. */
export function Logo({ size = 54 }: { size?: number }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ fontSize: size * 0.8 }}>🎓</Text>
      <Text style={[styles.logo, { fontSize: size, lineHeight: size * 1.15, color: colors.primary }]}>הצילו</Text>
      <Text style={[styles.logo, { fontSize: size, lineHeight: size * 1.15, color: colors.orange }]}>מבחן!</Text>
    </View>
  );
}

export function TestCard({ test, onPlay, children }: { test: Test; onPlay: () => void; children?: ReactNode }) {
  const s = SUBJECT_STYLE[test.subject] ?? SUBJECT_STYLE.other;
  return (
    <View style={[styles.card, shadow]}>
      <View style={styles.cardHeader}>
        <View style={[styles.cardIcon, { backgroundColor: s.tint }]}>
          <Text style={{ fontSize: 26 }}>{s.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.cardTitle, rtl]}>{test.title}</Text>
          <Text style={[styles.cardMeta, rtl]}>
            {SUBJECT_LABELS[test.subject] ?? SUBJECT_LABELS.other}
            {test.grade ? ` · כיתה ${test.grade}` : ''}
          </Text>
        </View>
        <Button title="לשחק!" variant="go" onPress={onPlay} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonBig: { paddingVertical: 15, alignSelf: 'stretch' },
  buttonText: { fontSize: 15, fontFamily: font.bold },
  mascot: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  logo: { fontFamily: font.extraBold, textAlign: 'center' },
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 14, marginBottom: 14 },
  cardHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  cardIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 17, fontFamily: font.bold, color: colors.text },
  cardMeta: { fontSize: 13, fontFamily: font.regular, color: colors.muted, marginTop: 3 },
});
