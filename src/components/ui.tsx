import { ReactNode } from 'react';
import { Image, ImageSourcePropType, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextStyle, useWindowDimensions, View, ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ltrMath } from '../lib/bidi';
import { Score } from '../lib/scores';
import { gameMeta, Subject, Test } from '../lib/types';
import { colors } from './colors';
import { worldArt, worldName, worldTint } from './worlds';

export const APP_NAME = 'הצילו, מבחן!';

export const images = {
  logo: require('../../assets/ui/logo.png'),
  family: require('../../assets/ui/family.png'),
  mascot: require('../../assets/story/wave.png'),
  writing: require('../../assets/story/write.png'),
  winning: require('../../assets/story/win.png'),
  sending: require('../../assets/story/send.png'),
  tickets: require('../../assets/story/tickets.png'),
  books: require('../../assets/story/books.png'),
  flight: require('../../assets/story/flight.jpg'),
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
  refresh: require('../../assets/ui/icons/refresh.png'),
  google: require('../../assets/ui/icons/google.png'),
};

export type IconName = keyof typeof icons;

export { colors };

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

/** What a pressed tappable does: it gives a little under the finger. `Button` sinks onto its edge instead. */
export const pressedStyle: ViewStyle = { transform: [{ scale: 0.97 }] };

/** For a Switch: the web draws its knob green otherwise. */
export const WHITE_THUMB = Platform.OS === 'web' ? ({ thumbColor: '#fff', activeThumbColor: '#fff' } as object) : null;

/** The games' outlined text: a thick dark outline on the web, a dark drop elsewhere. */
export function chunky(stroke = 5): TextStyle {
  const drop: TextStyle = { textShadowColor: colors.ink, textShadowOffset: { width: 0, height: stroke > 3 ? 3 : 2 }, textShadowRadius: 0.1 };
  return Platform.OS === 'web' ? ({ ...drop, WebkitTextStroke: `${stroke}px ${colors.ink}`, paintOrder: 'stroke fill' } as TextStyle) : drop;
}

/** The light ring and top highlight inside a panel, as in the games. */
const PANEL_SHADOW = `inset 0 0 0 2px ${colors.rim}, inset 0 4px 0 rgba(255,255,255,0.18)`;

/** A purple panel with a dark outline, used across the app like the panels in the games. */
export const cardStyle: ViewStyle = {
  backgroundColor: colors.card,
  borderRadius: 20,
  borderWidth: 3, borderColor: colors.ink,
  boxShadow: `${PANEL_SHADOW}, 0 10px 24px rgba(10,5,45,0.4)`,
};

/** A light field the parent types into, like the question card in the games. */
export const fieldStyle: TextStyle = {
  backgroundColor: colors.field,
  color: colors.fieldText,
  borderWidth: 3, borderColor: colors.ink,
  borderRadius: 16,
  boxShadow: `inset 0 3px 0 rgba(255,255,255,0.6), 0 0 0 3px ${colors.rim}`,
};

/** Page background: the games' purple night with soft rays, or white paper with faint dots, as the parent chose. */
export function Background({ children }: { children: ReactNode }) {
  return <View style={[{ flex: 1, backgroundColor: colors.bgTop }, Platform.OS === 'web' && ({ backgroundImage: colors.pattern, backgroundSize: colors.patternSize } as ViewStyle)]}>{children}</View>;
}

/**
 * On the web, the big call-to-action buttons breathe a soft glow and a shine passes over them now
 * and then, as in the games. Only the glow and the shine move; the button and its text stay still.
 */
const CTA_CSS = `
@property --glow-size{syntax:'<length>';inherits:false;initial-value:12px}
[data-cta]{isolation:isolate;overflow:hidden;animation:cta-breathe 2.6s ease-in-out infinite;box-shadow:inset 0 -6px 0 var(--bev),0 0 var(--glow-size) 2px var(--glow)!important}
[data-cta=create]{--bev:${colors.yellowDark};--glow:rgba(250,198,2,.55)}
[data-cta=go]{--bev:${colors.greenDark};--glow:rgba(83,206,23,.55)}
[data-cta=primary]{--bev:${colors.purpleDark};--glow:rgba(150,110,255,.55)}
[data-cta]::before{content:"";position:absolute;z-index:-1;top:-20%;bottom:-20%;left:-60%;width:40%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.55),transparent);animation:cta-shine 3.6s ease-in-out infinite;pointer-events:none}
@keyframes cta-breathe{0%,100%{--glow-size:10px}50%{--glow-size:24px}}
@keyframes cta-shine{0%,55%{left:-60%}85%,100%{left:130%}}
@media (prefers-reduced-motion:reduce){[data-cta],[data-cta]::before{animation:none}}
`;
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('cta-css')) {
  const tag = document.createElement('style');
  tag.id = 'cta-css';
  tag.textContent = CTA_CSS;
  document.head.appendChild(tag);
}

export function Icon({ name, size = 22, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <Image source={icons[name]} style={{ width: size, height: size, tintColor: name === 'star' || name === 'google' ? undefined : color }} resizeMode="contain" />;
}

/** Square white icon button, 44px, used for back, close and menu. `dark` is for a dark screen. */
export function IconButton({ icon, label, onPress, dark }: { icon: IconName; label: string; onPress: () => void; dark?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, dark && styles.iconButtonDark, pressed && pressedStyle]}>
      <Icon name={icon} size={20} color="#fff" />
    </Pressable>
  );
}

/** Top of each screen: the title, an optional back button before it, and actions on the other side. */
export function ScreenHeader({ title, back, children }: { title: string; back?: ReactNode; children?: ReactNode }) {
  const narrow = useWindowDimensions().width < 360;
  return (
    <SafeAreaView edges={['top']}>
      <View style={styles.header}>
        {back}
        <Text accessibilityRole="header" style={[styles.headerTitle, chunky(), rtl, narrow && { fontSize: 24, lineHeight: 32 }]} numberOfLines={2}>
          {title}
        </Text>
        {children}
      </View>
    </SafeAreaView>
  );
}

type Variant = 'go' | 'primary' | 'create' | 'soft' | 'danger';

/** The games' chunky buttons: a colour, a darker bevel at the bottom, and outlined white text, or dark text on the light one. */
const VARIANTS: Record<Variant, { bg: string; bevel: string; outlined: boolean; ink: string }> = {
  go: { bg: colors.green, bevel: colors.greenDark, outlined: true, ink: '#fff' },
  primary: { bg: colors.purple, bevel: colors.purpleDark, outlined: true, ink: '#fff' },
  create: { bg: colors.yellow, bevel: colors.yellowDark, outlined: true, ink: '#fff' },
  soft: { bg: colors.field, bevel: colors.softBevel, outlined: false, ink: colors.ink },
  danger: { bg: '#F2484B', bevel: '#B92226', outlined: true, ink: '#fff' },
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
  // The big yellow, green and purple buttons are the screen's call to action: they glow on the web.
  const cta = big && !disabled && variant !== 'soft' && variant !== 'danger' ? { dataSet: { cta: variant } } : null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      {...(cta as object)}
      style={({ pressed }) => [
        styles.button,
        big && styles.buttonBig,
        // The bevel is drawn inside the button, so the padding keeps the icon and label centred on the coloured face above it.
        { backgroundColor: v.bg, boxShadow: `inset 0 -${big ? 6 : 5}px 0 ${v.bevel}`, paddingBottom: big ? 6 : 5 },
        pressed && { transform: [{ translateY: 2 }] },
        disabled && { opacity: 0.5 },
        style,
      ]}>
      <View pointerEvents="none" style={[styles.gloss, !v.outlined && { opacity: 0.6 }]} />
      {icon === 'google' ? (
        <View style={styles.googleBadge}>
          <Icon name="google" size={big ? 22 : 18} />
        </View>
      ) : (
        icon && <Icon name={icon} size={big ? 22 : 18} color={v.ink} />
      )}
      <Text style={[styles.buttonText, big && styles.buttonTextBig, { color: v.ink }, v.outlined && chunky(big ? 5 : 4)]}>{title}</Text>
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
        placeholderTextColor={colors.fieldMuted}
        accessibilityLabel="חיפוש"
        autoCorrect={false}
        returnKeyType="search"
      />
      {!!value && (
        <Pressable accessibilityRole="button" accessibilityLabel="ניקוי החיפוש" hitSlop={8} onPress={() => onChange('')} style={({ pressed }) => pressed && pressedStyle}>
          <Icon name="close" size={16} color={colors.fieldMuted} />
        </Pressable>
      )}
    </View>
  );
}

export type Pose = 'mascot' | 'writing' | 'winning' | 'sending';

/** The app's owl mascot, Chachmon, shown next to the assistant's messages. */
export function Mascot({ size = 44, pose = 'mascot' }: { size?: number; pose?: Pose }) {
  return <Image source={images[pose]} style={{ width: size, height: size }} resizeMode="contain" />;
}

/** The picture at the top of a screen, with a spark on each side. */
export function Hero({ image, size }: { image: Pose | 'tickets'; size: number }) {
  return (
    <View style={styles.hero}>
      <Text aria-hidden style={[styles.spark, { color: '#EDA500', fontSize: 26, left: '17%', top: '27%' }]}>✦</Text>
      <Image source={images[image]} style={{ width: size, height: size }} resizeMode="contain" />
      <Text aria-hidden style={[styles.spark, { color: '#8554E8', fontSize: 20, right: '14%', top: '46%' }]}>✦</Text>
    </View>
  );
}

/** A text link in the accent colour, with an optional icon before it. */
export function LinkButton({ title, icon, onPress, label }: { title: string; icon?: IconName; onPress: () => void; label?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.link, pressed && pressedStyle]}>
      {icon && <Icon name={icon} size={20} color={colors.blue} />}
      <Text style={styles.linkText}>{title}</Text>
    </Pressable>
  );
}

/** A panel that covers the bottom of the screen. A tap outside closes it, unless `modal`. */
export function Sheet({ visible, title, onClose, children, footer, modal }: { visible: boolean; title?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; modal?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessible={false} style={styles.sheetBackdrop} onPress={modal ? undefined : onClose}>
        <Pressable accessible={false} style={[styles.sheet, { paddingBottom: 22 + bottom }]} onPress={() => {}}>
          <View style={styles.sheetHandle} />
          {!!title && (
            <View style={styles.sheetHead}>
              <Text accessibilityRole="header" style={[styles.sheetTitle, chunky(), rtl]} numberOfLines={2}>
                {title}
              </Text>
              <IconButton icon="close" label="סגירה" onPress={onClose} />
            </View>
          )}
          <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * A game as a wide picture with its title under it: Chachmon's rocket for space, and the world's
 * own picture on its colour for the others.
 */
export function GameFeature({ test, meta }: { test: Pick<Test, 'title' | 'theme' | 'subject'>; meta?: string }) {
  return (
    <View style={styles.feature}>
      {test.theme === 'space' ? (
        <Image source={images.flight} style={styles.featureImage} resizeMode="cover" />
      ) : (
        <View style={[styles.featureImage, styles.featureWorld, { backgroundColor: worldTint(test.theme) }]}>
          <GameArt test={test} size={132} />
        </View>
      )}
      <View style={{ padding: 15, gap: 2 }}>
        {!!meta && <Text style={[styles.featureMeta, rtl]}>{meta}</Text>}
        <Text style={[styles.featureTitle, rtl]}>{ltrMath(test.title)}</Text>
      </View>
    </View>
  );
}

/** A game's picture: its world, or its subject when the world is unknown. */
export function GameArt({ test, size }: { test: Pick<Test, 'theme' | 'subject'>; size: number }) {
  const world = worldArt(test.theme);
  if (world) return <Image source={world} style={{ width: size, height: size }} resizeMode="contain" />;
  const s = SUBJECT_STYLE[test.subject] ?? SUBJECT_STYLE.other;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 4, backgroundColor: colors.blueSoft, alignItems: 'center', justifyContent: 'center' }}>
      {s.icon ? (
        <Image source={s.icon} style={{ width: size * 0.7, height: size * 0.7 }} resizeMode="contain" />
      ) : (
        <Icon name={s.line!} size={size * 0.5} color={colors.blue} />
      )}
    </View>
  );
}

/** "ציון 5/6" on green, or "not played yet" on yellow. `short` shows the numbers alone. */
export function ScoreBadge({ score, short }: { score?: Score; short?: boolean }) {
  return (
    <View style={[styles.badge, score ? styles.badgeScore : styles.badgeNew]}>
      <Text style={[styles.badgeText, { color: colors.ink }]}>
        {score ? `${short ? '' : 'ציון '}${score.score}/${score.total}` : 'עוד לא שיחקו'}
      </Text>
    </View>
  );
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
 * White card for a game: its picture, the title, and its best score with a link to the report.
 * Without children it carries its own play button; with them, the actions are the caller's.
 */
export function TestCard({
  test,
  score,
  onPlay,
  isNew,
  hideUnplayed,
  onReport,
  children,
}: {
  test: Test;
  score?: Score;
  onPlay: () => void;
  /** Marks a game the parent has just created. */
  isNew?: boolean;
  /** Shows no "not played yet" badge, only a score once there is one. */
  hideUnplayed?: boolean;
  /** Opens the results; offered once the game was played. */
  onReport?: () => void;
  children?: ReactNode;
}) {
  const world = test.theme === 'surprise' ? '' : worldName(test.theme);
  return (
    <View style={[cardStyle, styles.testCard, isNew && styles.testNew]}>
      {isNew && (
        <View style={styles.newStar} accessibilityLabel="חדש">
          <Icon name="starSolid" size={30} color={colors.yellow} />
        </View>
      )}
      <View style={styles.testTop}>
        <GameArt test={test} size={62} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.testTitle, rtl]}>{ltrMath(test.title)}</Text>
          <Text style={[styles.testMeta, rtl]}>{[gameMeta(test), world].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      {(score || !hideUnplayed) && (
        <View style={styles.testScore}>
          <ScoreBadge score={score} />
          {score && onReport && <LinkButton title="דוח תוצאות" icon="chart" onPress={onReport} />}
        </View>
      )}
      {children ?? <Button title="לשחק" icon="play" variant="create" onPress={onPlay} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 10, width: '100%', maxWidth: 600, alignSelf: 'center' },
  headerTitle: { flex: 1, fontFamily: font.black, fontSize: 30, lineHeight: 38, color: colors.title },
  iconButton: { width: 44, height: 44, borderRadius: 13, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.purple, alignItems: 'center', justifyContent: 'center', boxShadow: `inset 0 -4px 0 ${colors.purpleDark}, 0 0 0 2px ${colors.rim}` },
  iconButtonDark: { backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 0, boxShadow: 'none' },
  button: { flexDirection: 'row-reverse', gap: 8, borderRadius: 14, minHeight: 48, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 3, borderWidth: 3, borderColor: colors.ink, overflow: 'hidden' },
  buttonBig: { alignSelf: 'stretch', borderRadius: 18, minHeight: 58, marginBottom: 4 },
  gloss: { position: 'absolute', top: 3, left: 8, right: 8, height: '38%', borderTopLeftRadius: 11, borderTopRightRadius: 11, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, backgroundColor: 'rgba(255,255,255,0.28)' },
  buttonText: { fontSize: 17, fontFamily: font.black, flexShrink: 1, textAlign: 'center' },
  googleBadge: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  buttonTextBig: { fontSize: 21 },
  search: { ...fieldStyle, flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, paddingHorizontal: 14 },
  searchInput: { flex: 1, height: '100%', fontSize: 16, fontFamily: font.medium, color: colors.fieldText },
  testCard: { padding: 14, gap: 12, marginBottom: 16 },
  testNew: { borderColor: colors.yellow, marginTop: 8 },
  newStar: { position: 'absolute', top: -14, left: 12, zIndex: 1 },
  testTop: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  testScore: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', minHeight: 30, marginVertical: -4 },
  testTitle: { fontFamily: font.extraBold, fontSize: 18, color: colors.text },
  testMeta: { fontFamily: font.regular, fontSize: 14, color: colors.muted },
  badge: { alignSelf: 'center', borderRadius: 11, borderWidth: 3, borderColor: colors.ink, paddingHorizontal: 10, paddingVertical: 3 },
  badgeNew: { backgroundColor: colors.yellow, boxShadow: `inset 0 -3px 0 ${colors.yellowDark}` },
  badgeScore: { backgroundColor: colors.green, boxShadow: `inset 0 -3px 0 ${colors.greenDark}` },
  badgeText: { fontFamily: font.extraBold, fontSize: 14 },
  hero: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute' },
  link: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 44 },
  linkText: { fontSize: 15, fontFamily: font.bold, color: colors.blue },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(10,5,40,0.6)', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 600, maxHeight: '96%', alignSelf: 'center', backgroundColor: colors.sheet, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 3, borderBottomWidth: 0, borderColor: colors.ink, boxShadow: PANEL_SHADOW, paddingTop: 12, gap: 14 },
  sheetHandle: { width: 38, height: 5, borderRadius: 5, backgroundColor: colors.rim, alignSelf: 'center' },
  sheetHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingHorizontal: 20 },
  sheetTitle: { flex: 1, fontFamily: font.black, fontSize: 26, lineHeight: 34, color: colors.title },
  sheetBody: { paddingHorizontal: 20, paddingBottom: 4, gap: 14 },
  feature: { backgroundColor: '#171145', borderRadius: 20, borderWidth: 3, borderColor: colors.ink, overflow: 'hidden' },
  featureImage: { width: '100%', height: 158 },
  featureWorld: { alignItems: 'center', justifyContent: 'center' },
  featureMeta: { fontSize: 14, fontFamily: font.regular, color: '#E3DDFF' },
  featureTitle: { fontSize: 21, lineHeight: 28, fontFamily: font.bold, color: '#fff' },
});
