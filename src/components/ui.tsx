import { ReactNode } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleSheet, Text, TextInput, TextStyle, View, ViewStyle } from 'react-native';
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
  /** Notebook paper. */
  bgTop: '#F7F4EE',
  bgBottom: '#F7F4EE',
  card: '#FFFFFF',
  border: '#E4DDD1',
  /** A raised surface on paper: tiles, segmented controls. */
  raised: '#EFE9DF',
  text: '#1F1B16',
  muted: '#5E554A',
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

/** What a pressed tappable does: it gives a little under the finger. `Button` sinks onto its edge instead. */
export const pressedStyle: ViewStyle = { transform: [{ scale: 0.97 }] };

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
      style={({ pressed }) => [styles.iconButton, dark ? styles.iconButtonDark : shadow, pressed && pressedStyle]}>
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

/** A search field, with a button that clears it once something is typed. */
export function SearchBox({ value, onChange, placeholder = 'חיפוש לפי שם, נושא או כיתה' }: { value: string; onChange: (text: string) => void; placeholder?: string }) {
  return (
    <View style={styles.search}>
      <TextInput
        style={[styles.searchInput, rtl]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel="חיפוש"
        autoCorrect={false}
        returnKeyType="search"
      />
      {!!value && (
        <Pressable accessibilityRole="button" accessibilityLabel="ניקוי החיפוש" hitSlop={8} onPress={() => onChange('')} style={({ pressed }) => pressed && pressedStyle}>
          <Icon name="close" size={16} color={colors.muted} />
        </Pressable>
      )}
    </View>
  );
}

/** The app's owl mascot, Chachmon, shown next to the assistant's messages. */
export function Mascot({ size = 44 }: { size?: number }) {
  return <Image source={images.mascot} style={{ width: size, height: size }} resizeMode="contain" />;
}

/** Each subject's picture: a drawn illustration, or a line icon where there is none. */
const SUBJECT_STYLE: Record<Subject, { icon?: ImageSourcePropType; line?: IconName }> = {
  math: { icon: images.math },
  language: { icon: images.book },
  english: { line: 'globe' },
  reading: { icon: images.book },
  other: { line: 'starSolid' },
};

/**
 * White card for a game: a subject tile, the title, and its best score.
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
    <View style={[cardStyle, styles.testCard, isNew && styles.testNew]}>
      {isNew && (
        <View style={styles.newStar} accessibilityLabel="חדש">
          <Icon name="starSolid" size={30} color={colors.yellow} />
        </View>
      )}
      <View style={styles.testTop}>
        <View style={styles.testIconTile}>
          {s.icon ? (
            <Image source={s.icon} style={{ width: 40, height: 40 }} resizeMode="contain" />
          ) : (
            <Icon name={s.line!} size={30} color={s.line === 'starSolid' ? colors.yellowDark : colors.text} />
          )}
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
  headerTitle: { flex: 1, fontFamily: font.extraBold, fontSize: 24, color: colors.text },
  iconButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  iconButtonDark: { backgroundColor: '#3A2F86' },
  button: { flexDirection: 'row-reverse', gap: 8, borderRadius: 14, minHeight: 46, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  buttonBig: { alignSelf: 'stretch', borderRadius: 20, minHeight: 60, marginBottom: 6 },
  buttonText: { fontSize: 16, fontFamily: font.bold },
  googleBadge: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  buttonTextBig: { fontSize: 20 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, borderWidth: 2, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, backgroundColor: colors.card },
  searchInput: { flex: 1, height: '100%', fontSize: 16, fontFamily: font.regular, color: colors.text },
  testCard: { padding: 14, gap: 12, marginBottom: 16 },
  testNew: { borderWidth: 2, borderColor: colors.yellow, marginTop: 8 },
  newStar: { position: 'absolute', top: -14, left: 12, zIndex: 1 },
  testTop: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  testIconTile: { width: 60, height: 60, borderRadius: 16, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  testTitle: { fontFamily: font.bold, fontSize: 17, color: colors.text },
  testMeta: { fontFamily: font.regular, fontSize: 14, color: colors.muted },
  badge: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, alignSelf: 'flex-end', borderRadius: 9999, paddingHorizontal: 10, paddingVertical: 3, marginTop: 2 },
  badgeNew: { backgroundColor: '#FFF1D0' },
  badgeScore: { backgroundColor: '#DCFCE7' },
  badgeText: { fontFamily: font.bold, fontSize: 13 },
});
