import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';

import { SUBJECT_LABELS, Test } from '../lib/types';

export const colors = {
  bg: '#f4f7fb',
  card: '#ffffff',
  primary: '#2563eb',
  primarySoft: '#dbeafe',
  text: '#111827',
  muted: '#6b7280',
  border: '#e5e7eb',
  danger: '#dc2626',
  success: '#16a34a',
};

/** All text in the app is Hebrew: right-aligned, right-to-left. */
export const rtl: TextStyle = { textAlign: 'right', writingDirection: 'rtl' };

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'soft' | 'danger';
  disabled?: boolean;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        variant === 'soft' && styles.buttonSoft,
        variant === 'danger' && styles.buttonDanger,
        (pressed || disabled) && { opacity: 0.6 },
        style,
      ]}>
      <Text style={[styles.buttonText, variant !== 'primary' && { color: variant === 'danger' ? colors.danger : colors.primary }]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function TestCard({ test, onPlay, children }: { test: Test; onPlay: () => void; children?: ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.cardTitle, rtl]}>{test.title}</Text>
          <Text style={[styles.cardMeta, rtl]}>
            {SUBJECT_LABELS[test.subject] ?? SUBJECT_LABELS.other}
            {test.grade ? ` · כיתה ${test.grade}` : ''}
          </Text>
        </View>
        <Button title="▶ שחקו" onPress={onPlay} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSoft: { backgroundColor: colors.primarySoft },
  buttonDanger: { backgroundColor: '#fee2e2' },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  cardMeta: { fontSize: 13, color: colors.muted, marginTop: 2 },
});
