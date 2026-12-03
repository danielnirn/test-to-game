import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Score } from '../lib/scores';
import { Subject, SUBJECT_LABELS, Test } from '../lib/types';

export const APP_NAME = 'הצילו, מבחן!';

export const images = {
  logo: require('../../assets/ui/logo.png'),
  family: require('../../assets/ui/family.png'),
  mascot: require('../../assets/ui/mascot.png'),
  math: require('../../assets/ui/icon-math.png'),
  checklist: require('../../assets/ui/icon-checklist.png'),
  book: require('../../assets/ui/icon-book.png'),
};

export const colors = {
  bgTop: '#D9F0FF',
  bgBottom: '#E6E0FF',
  card: '#FFFFFF',
  border: '#CBD5E1',
  text: '#1E3A5F',
  muted: '#64748B',
  blue: '#0284C7',
  blueSoft: '#E0F2FE',
  green: '#16A34A',
  orange: '#EA580C',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  aiBubble: '#3B9FE8',
  parentBubble: '#34B36B',
};

const GRADIENTS = {
  go: ['#4ADE80', '#16A34A'],
  primary: ['#38BDF8', '#0284C7'],
  create: ['#FB923C', '#EA580C'],
} as const;

export const font = {
  regular: 'Rubik_400Regular',
  medium: 'Rubik_500Medium',
  bold: 'Rubik_700Bold',
  extraBold: 'Rubik_800ExtraBold',
};

/** All text in the app is Hebrew: right-aligned, right-to-left. */
export const rtl: TextStyle = { textAlign: 'right', writingDirection: 'rtl' };

export const shadow: ViewStyle = {
  shadowColor: '#4B6A9B',
  shadowOpacity: 0.16,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

/** White container used across the app: 24px corners, light border, soft shadow. */
export const cardStyle: ViewStyle = {
  backgroundColor: colors.card,
  borderRadius: 24,
  borderWidth: 1,
  borderColor: colors.border,
  ...shadow,
};

/** Page background: pastel sky blue fading into light lavender. */
export function Background({ children }: { children: ReactNode }) {
  return (
    <LinearGradient colors={[colors.bgTop, colors.bgBottom]} style={{ flex: 1 }}>
      {children}
    </LinearGradient>
  );
}

/** Top of each tab screen: a small illustration and the screen title. */
export function ScreenHeader({ title, icon }: { title: string; icon: ImageSourcePropType }) {
  return (
    <SafeAreaView edges={['top']}>
      <View style={styles.header}>
        <Image source={icon} style={styles.headerIcon} resizeMode="contain" />
        <Text style={styles.headerTitle}>{title}</Text>
      </View>
    </SafeAreaView>
  );
}

type Variant = 'go' | 'primary' | 'create' | 'soft' | 'danger';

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
  const gradient = variant === 'soft' || variant === 'danger' ? null : GRADIENTS[variant];
  const label = (
    <Text
      style={[
        styles.buttonText,
        big && { fontSize: 19 },
        gradient ? styles.buttonTextOnGradient : { color: variant === 'danger' ? colors.danger : colors.blue },
      ]}>
      {title}
    </Text>
  );
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.buttonWrap,
        big && { alignSelf: 'stretch' },
        gradient && shadow,
        (pressed || disabled) && { opacity: 0.6 },
        style,
      ]}>
      {gradient ? (
        <LinearGradient colors={gradient} style={[styles.button, big && styles.buttonBig]}>
          {label}
        </LinearGradient>
      ) : (
        <View style={[styles.button, big && styles.buttonBig, { backgroundColor: variant === 'danger' ? colors.dangerSoft : colors.blueSoft }]}>
          {label}
        </View>
      )}
    </Pressable>
  );
}

/** The app's book mascot, shown next to the assistant's messages. */
export function Mascot({ size = 44 }: { size?: number }) {
  return <Image source={images.mascot} style={{ width: size, height: size }} resizeMode="contain" />;
}

const SUBJECT_STYLE: Record<Subject, { gradient: readonly [string, string]; icon?: ImageSourcePropType; emoji?: string }> = {
  math: { gradient: ['#5EBBF7', '#2B8FE3'], icon: images.math },
  language: { gradient: ['#FDB56B', '#F58220'], icon: images.book },
  english: { gradient: ['#B9A6FA', '#8A63F2'], emoji: '🔤' },
  reading: { gradient: ['#5FD9A5', '#17A673'], icon: images.book },
  other: { gradient: ['#FCD25A', '#F0A31A'], emoji: '⭐' },
};

/**
 * Colourful subject card for a game, with its best score and a play button.
 * With `onMenu` the header stays calm: a ⋮ button and the score only, and the actions are the
 * caller's, in `children`.
 */
export function TestCard({
  test,
  score,
  onPlay,
  onMenu,
  children,
}: {
  test: Test;
  score?: Score;
  onPlay: () => void;
  onMenu?: () => void;
  children?: ReactNode;
}) {
  const s = SUBJECT_STYLE[test.subject] ?? SUBJECT_STYLE.other;
  const badge = (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{score ? `⭐ ציון ${score.score}/${score.total}` : 'עוד לא שיחקו'}</Text>
    </View>
  );
  return (
    <View style={[styles.testCard, shadow]}>
      <LinearGradient colors={s.gradient} style={styles.testTop}>
        <View style={styles.testIconTile}>
          {s.icon ? (
            <Image source={s.icon} style={{ width: 44, height: 44 }} resizeMode="contain" />
          ) : (
            <Text style={{ fontSize: 30 }}>{s.emoji}</Text>
          )}
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={[styles.testTitle, rtl]}>{test.title}</Text>
          <Text style={[styles.testMeta, rtl]}>
            {SUBJECT_LABELS[test.subject] ?? SUBJECT_LABELS.other}
            {test.grade ? ` · כיתה ${test.grade}` : ''}
          </Text>
          {!onMenu && (
            <View style={styles.testRow}>
              <Button title="לשחק!" variant="go" onPress={onPlay} />
              {badge}
            </View>
          )}
        </View>
        {onMenu && (
          <View style={styles.testSide}>
            <Pressable accessibilityRole="button" accessibilityLabel="עוד פעולות" onPress={onMenu} hitSlop={10} style={styles.menuBtn}>
              <Text style={styles.menuDots}>⋮</Text>
            </Pressable>
            {badge}
          </View>
        )}
      </LinearGradient>
      {children && <View style={styles.testFooter}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', paddingTop: 10, paddingBottom: 12, gap: 4 },
  headerIcon: { width: 64, height: 64 },
  headerTitle: { fontFamily: font.extraBold, fontSize: 26, color: colors.text },
  buttonWrap: { borderRadius: 9999 },
  button: { borderRadius: 9999, paddingVertical: 10, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  buttonBig: { paddingVertical: 15 },
  buttonText: { fontSize: 15, fontFamily: font.bold },
  buttonTextOnGradient: { color: '#fff', textShadowColor: 'rgba(0,0,0,0.28)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  testCard: { borderRadius: 24, marginBottom: 16, backgroundColor: colors.card },
  testTop: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 16, borderRadius: 24 },
  testIconTile: { width: 64, height: 64, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' },
  testTitle: { fontFamily: font.bold, fontSize: 18, color: '#fff', textShadowColor: 'rgba(0,0,0,0.2)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  testMeta: { fontFamily: font.medium, fontSize: 13, color: 'rgba(255,255,255,0.92)' },
  testRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, marginTop: 2, flexWrap: 'wrap' },
  badge: { backgroundColor: 'rgba(255,255,255,0.28)', borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 6 },
  badgeText: { fontFamily: font.medium, fontSize: 13, color: '#fff' },
  testSide: { alignSelf: 'stretch', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  menuBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  menuDots: { fontSize: 24, lineHeight: 28, color: '#fff', fontFamily: font.bold },
  testFooter: { padding: 18 },
});
