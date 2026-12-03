import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Background, cardStyle, colors, edge, font, Icon, IconButton, IconName, Mascot, rtl } from '../components/ui';

interface Pack {
  id: string;
  tests: number;
  /** Price in shekels. */
  price: number;
  icon: IconName;
  badge?: string;
}

const PACKS: Pack[] = [
  { id: 'pack-5', tests: 5, price: 9, icon: 'star' },
  { id: 'pack-15', tests: 15, price: 19, icon: 'backpack' },
  { id: 'pack-30', tests: 30, price: 32, icon: 'trophy', badge: 'הכי משתלם' },
  { id: 'pack-60', tests: 60, price: 59, icon: 'bag' },
];

const PERKS = ['כל העולמות וכל סוגי המשחק', 'דוח התקדמות אחרי כל משחק', 'שליחה לכמה ילדים בלי הגבלה'];

/** Where a parent buys more games. Payment is not connected yet, so buying only shows a notice. */
export default function Shop() {
  const router = useRouter();
  const [notice, setNotice] = useState(false);

  return (
    <Background>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={[styles.header, styles.wide]}>
          <IconButton icon="close" label="סגירה" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
        <ScrollView contentContainerStyle={[styles.content, styles.wide]}>
          <View style={styles.hero}>
            <Mascot size={110} />
            <Text style={styles.title}>עוד מבחנים</Text>
            <Text style={styles.subtitle}>בוחרים חבילה, וממשיכים ליצור משחקים לכל מבחן שמגיע.</Text>
          </View>

          {PACKS.map((p) => {
            const hot = !!p.badge;
            return (
              <View key={p.id} style={[styles.pack, hot ? [styles.packHot, edge(colors.blueDark, 6)] : [cardStyle, edge(colors.border, 5)]]}>
                {p.badge && (
                  <View style={[styles.badge, edge(colors.yellowDark, 3)]}>
                    <Text style={styles.badgeText}>{p.badge}</Text>
                  </View>
                )}
                <View style={[styles.tile, { backgroundColor: hot ? 'rgba(255,255,255,0.16)' : '#E0F2FE' }]}>
                  <Icon name={p.icon} size={38} color={hot ? colors.yellow : '#0773A6'} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.packTitle, rtl, hot && { color: '#fff' }]}>{p.tests} מבחנים</Text>
                  <Text style={[styles.packMeta, rtl, hot && { color: 'rgba(255,255,255,0.92)' }]}>{Number((p.price / p.tests).toFixed(1))} ₪ למבחן</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`קנייה של ${p.tests} מבחנים ב-${p.price} ₪`} onPress={() => setNotice(true)} style={[styles.price, edge(colors.yellowDark, 5)]}>
                  <Text style={styles.priceText}>{p.price} ₪</Text>
                </Pressable>
              </View>
            );
          })}

          {notice && (
            <View style={[cardStyle, styles.notice]}>
              <Text style={[rtl, styles.noticeText]}>התשלום ייפתח בקרוב 🙏</Text>
            </View>
          )}

          <View style={styles.perks}>
            <Text style={[styles.perksTitle, rtl]}>בכל חבילה</Text>
            {PERKS.map((p) => (
              <View key={p} style={styles.perk}>
                <View style={styles.perkDot}>
                  <Icon name="check" size={13} color="#fff" />
                </View>
                <Text style={[styles.perkText, rtl]}>{p}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.small}>תשלום חד-פעמי, בלי מנוי. המבחנים שקניתם נשארים שלכם.</Text>
        </ScrollView>
      </SafeAreaView>
    </Background>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  header: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 14 },
  content: { padding: 20, paddingTop: 0, gap: 16 },
  hero: { alignItems: 'center', gap: 4 },
  title: { fontSize: 28, fontFamily: font.black, color: colors.text, marginTop: 4 },
  subtitle: { fontSize: 16, lineHeight: 23, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  pack: { flexDirection: 'row-reverse', alignItems: 'center', gap: 14, padding: 16, borderRadius: 24, marginBottom: 6 },
  packHot: { backgroundColor: colors.blue, paddingTop: 22, marginTop: 8 },
  badge: { position: 'absolute', top: -12, right: 18, backgroundColor: colors.yellow, borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 5 },
  badgeText: { fontSize: 13, fontFamily: font.extraBold, color: colors.yellowInk },
  tile: { width: 64, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  packTitle: { fontSize: 20, fontFamily: font.black, color: colors.text },
  packMeta: { fontSize: 14, fontFamily: font.regular, color: colors.muted },
  price: { height: 52, paddingHorizontal: 18, borderRadius: 16, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' },
  priceText: { fontSize: 18, fontFamily: font.black, color: colors.yellowInk },
  notice: { padding: 14 },
  noticeText: { fontSize: 15, fontFamily: font.medium, color: colors.text, textAlign: 'center' },
  perks: { backgroundColor: colors.card, borderRadius: 22, padding: 16, gap: 12 },
  perksTitle: { fontSize: 16, fontFamily: font.extraBold, color: colors.text },
  perk: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  perkDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  perkText: { flex: 1, fontSize: 15, fontFamily: font.regular, color: colors.text },
  small: { fontSize: 14, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
});
