import { ReactNode } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ltrMath } from '../lib/bidi';
import { Score } from '../lib/scores';
import { gameLook, Subject, SUBJECT_LABELS, Test } from '../lib/types';

export const APP_NAME = 'הצילו, מבחן!';

export const images = {
  logo: require('../../assets/ui/logo.png'),
  family: require('../../assets/ui/family.png'),
  mascot: require('../../assets/ui/icons/owl.png'),
  math: require('../../assets/ui/icon-math.png'),
  checklist: require('../../assets/ui/icon-checklist.png'),
  book: require('../../assets/ui/icon-book.png'),
};

/** Single-colour icons, drawn black and tinted where used; `star` and `google` keep their own colours. */
export const icons = {
  star: require('../../assets/ui/icons/star.png'),
  starSolid: require('../../assets/ui/icons/star-solid.png'),
  camera: require('../../assets/ui/icons/camera.png'),
  clip: require('../../assets/ui/icons/clip.png'),
  send: require('../../assets/ui/icons/send.png'),
  back: require('../../assets/ui/icons/back.png'),
  close: require('../../assets/ui/icons/close.png'),
  dots: require('../../assets/ui/icons/dots.png'),
  plus: require('../../assets/ui/icons/plus.png'),
  check: require('../../assets/ui/icons/check.png'),
  library: require('../../assets/ui/icons/library.png'),
  chart: require('../../assets/ui/icons/chart.png'),
  share: require('../../assets/ui/icons/share.png'),
  file: require('../../assets/ui/icons/file.png'),
  globe: require('../../assets/ui/icons/globe.png'),
  trash: require('../../assets/ui/icons/trash.png'),
  play: require('../../assets/ui/icons/play.png'),
  kid: require('../../assets/ui/icons/kid.png'),
  map: require('../../assets/ui/icons/map.png'),
  list: require('../../assets/ui/icons/list.png'),
  bag: require('../../assets/ui/icons/bag.png'),
  trophy: require('../../assets/ui/icons/trophy.png'),
  backpack: require('../../assets/ui/icons/backpack.png'),
  refresh: require('../../assets/ui/icons/refresh.png'),
  google: require('../../assets/ui/icons/google.png'),
};

export type IconName = keyof typeof icons;

export const colors = {
  bgTop: '#EEF2FF',
  bgBottom: '#EEF2FF',
  card: '#FFFFFF',
  border: '#D4D2F0',
  text: '#1E1B4B',
  muted: '#4B4869',
  /** The app's accent (purple). */
  blue: '#5B3DF5',
  blueDark: '#3B22C9',
  blueSoft: '#EAE6FF',
  green: '#15994A',
  greenDark: '#0E6B33',
  yellow: '#FFC531',
  yellowDark: '#D98E00',
  yellowInk: '#3A2300',
  orange: '#C2410C',
  danger: '#C2302A',
  dangerSoft: '#FFE4E2',
  aiBubble: '#FFFFFF',
  parentBubble: '#5B3DF5',
};

export const font = {
  regular: 'Rubik_400Regular',
  medium: 'Rubik_500Medium',
  bold: 'Rubik_700Bold',
  extraBold: 'Rubik_800ExtraBold',
  black: 'Rubik_900Black',
};

/** All text in the app is Hebrew: right-aligned, right-to-left. */
export const rtl: TextStyle = { textAlign: 'right', writingDirection: 'rtl' };

/** The design's flat "sticker" shadow: a solid edge under the element, no blur. */
export function edge(color: string = colors.border, height = 4): ViewStyle {
  return { shadowColor: color, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 0, height }, elevation: 0 };
}

export const shadow: ViewStyle = edge();

/** White container used across the app: 22px corners and a solid lavender edge. */
export const cardStyle: ViewStyle = {
  backgroundColor: colors.card,
  borderRadius: 22,
  ...shadow,
};

/** Page background: a calm lavender. */
export function Background({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1, backgroundColor: colors.bgTop }}>{children}</View>;
}

export function Icon({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <Image source={icons[name]} style={{ width: size, height: size, tintColor: name === 'star' || name === 'google' ? undefined : color }} resizeMode="contain" />;
}

/** Square white icon button, 44px, used for back, close and menu. */
export function IconButton({ icon, label, onPress, dark }: { icon: IconName; label: string; onPress: () => void; dark?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, dark ? styles.iconButtonDark : shadow, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={20} color={dark ? '#fff' : colors.text} />
    </Pressable>
  );
}

/** Top of each screen: the title, an optional back button before it, and actions on the other side. */
export function ScreenHeader({ title, back, children }: { title: string; back?: ReactNode; children?: ReactNode }) {
  return (
    <SafeAreaView edges={['top']}>
      <View style={styles.header}>
        {back}
        <Text style={[styles.headerTitle, rtl]} numberOfLines={1}>
          {title}
        </Text>
        {children}
      </View>
    </SafeAreaView>
  );
}

type Variant = 'go' | 'primary' | 'create' | 'soft' | 'danger';

const VARIANTS: Record<Variant, { bg: string; edge?: string; ink: string; border?: string }> = {
  go: { bg: colors.green, edge: colors.greenDark, ink: '#fff' },
  primary: { bg: colors.blue, edge: colors.blueDark, ink: '#fff' },
  create: { bg: colors.yellow, edge: colors.yellowDark, ink: colors.yellowInk },
  soft: { bg: colors.card, ink: colors.text, border: colors.border },
  danger: { bg: colors.dangerSoft, ink: colors.danger },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  big,
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  big?: boolean;
  icon?: IconName;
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
        v.edge && edge(v.edge, big ? 6 : 4),
        v.border && { borderWidth: 2, borderColor: v.border },
        pressed && { transform: [{ translateY: 2 }] },
        disabled && { opacity: 0.5 },
        style,
      ]}>
      {icon === 'google' ? (
        <View style={styles.googleBadge}>
          <Icon name="google" size={big ? 22 : 18} />
        </View>
      ) : (
        icon && <Icon name={icon} size={big ? 22 : 18} color={v.ink} />
      )}
      <Text style={[styles.buttonText, big && styles.buttonTextBig, { color: v.ink }]}>{title}</Text>
    </Pressable>
  );
}

/** The app's owl mascot, Chachmon, shown next to the assistant's messages. */
export function Mascot({ size = 44 }: { size?: number }) {
  return <Image source={images.mascot} style={{ width: size, height: size }} resizeMode="contain" />;
}

const SUBJECT_STYLE: Record<Subject, { bg: string; icon?: ImageSourcePropType; emoji?: string }> = {
  math: { bg: '#5B3DF5', icon: images.math },
  language: { bg: '#FF9F43', icon: images.book },
  english: { bg: '#0EA5E9', emoji: '🔤' },
  reading: { bg: '#15994A', icon: images.book },
  other: { bg: '#F472B6', emoji: '⭐' },
};

/**
 * White card for a game: a coloured subject tile, the title, and its best score.
 * Without children it carries its own play button; with them, the actions are the caller's.
 */
export function TestCard({
  test,
  score,
  onPlay,
  isNew,
  hideUnplayed,
  children,
}: {
  test: Test;
  score?: Score;
  onPlay: () => void;
  /** Marks a game the parent has just created. */
  isNew?: boolean;
  /** Shows no "not played yet" badge, only a score once there is one. */
  hideUnplayed?: boolean;
  children?: ReactNode;
}) {
  const s = SUBJECT_STYLE[test.subject] ?? SUBJECT_STYLE.other;
  const look = gameLook(test);
  return (
    <View style={[cardStyle, styles.testCard, isNew && [styles.testNew, edge(colors.yellowDark, 5)]]}>
      {isNew && (
        <View style={styles.newPill}>
          <Text style={styles.newText}>חדש!</Text>
        </View>
      )}
      <View style={styles.testTop}>
        <View style={[styles.testIconTile, { backgroundColor: s.bg }]}>
          <View style={styles.testIconInner}>
            {s.icon ? <Image source={s.icon} style={{ width: 36, height: 36 }} resizeMode="contain" /> : <Text style={{ fontSize: 26 }}>{s.emoji}</Text>}
          </View>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.testTitle, rtl]}>{ltrMath(test.title)}</Text>
          <Text style={[styles.testMeta, rtl]}>
            {SUBJECT_LABELS[test.subject] ?? SUBJECT_LABELS.other}
            {test.grade ? ` · כיתה ${test.grade}` : ''}
          </Text>
          {!!look && <Text style={[styles.testMeta, rtl]}>{look}</Text>}
          {(score || !hideUnplayed) && (
            <View style={[styles.badge, score ? styles.badgeScore : styles.badgeNew]}>
              {score && <Icon name="star" size={14} />}
              <Text style={[styles.badgeText, { color: score ? colors.greenDark : '#8A4B00' }]}>
                {score ? `ציון ${score.score}/${score.total}` : 'עוד לא שיחקו'}
              </Text>
            </View>
          )}
        </View>
      </View>
      {children ?? <Button title="לשחק" icon="play" variant="create" onPress={onPlay} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12, width: '100%', maxWidth: 600, alignSelf: 'center' },
  headerTitle: { flex: 1, fontFamily: font.black, fontSize: 24, color: colors.text },
  iconButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  iconButtonDark: { backgroundColor: '#3A2F86' },
  button: { flexDirection: 'row-reverse', gap: 8, borderRadius: 14, minHeight: 46, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  buttonBig: { alignSelf: 'stretch', borderRadius: 20, minHeight: 60, marginBottom: 6 },
  buttonText: { fontSize: 16, fontFamily: font.extraBold },
  googleBadge: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  buttonTextBig: { fontSize: 20 },
  testCard: { padding: 14, gap: 12, marginBottom: 16 },
  testNew: { borderWidth: 3, borderColor: colors.yellow, marginTop: 10 },
  newPill: { position: 'absolute', top: -13, right: 16, backgroundColor: colors.yellow, borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 4, zIndex: 1 },
  newText: { fontFamily: font.extraBold, fontSize: 13, color: colors.yellowInk },
  testTop: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  testIconTile: { width: 60, height: 60, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  testIconInner: { width: 46, height: 46, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  testTitle: { fontFamily: font.extraBold, fontSize: 17, color: colors.text },
  testMeta: { fontFamily: font.regular, fontSize: 14, color: colors.muted },
  badge: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, alignSelf: 'flex-end', borderRadius: 9999, paddingHorizontal: 10, paddingVertical: 3, marginTop: 2 },
  badgeNew: { backgroundColor: '#FFF1D0' },
  badgeScore: { backgroundColor: '#DCFCE7' },
  badgeText: { fontFamily: font.bold, fontSize: 13 },
});
