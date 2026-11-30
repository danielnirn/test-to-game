import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Background, Button, cardStyle, colors, font, Mascot, rtl, shadow } from '../components/ui';

interface Pack {
  id: string;
  tests: number;
  /** Price in shekels. */
  price: number;
  emoji: string;
  gradient: readonly [string, string];
  badge?: string;
}

const PACKS: Pack[] = [
  { id: 'pack-10', tests: 10, price: 25, emoji: '🎒', gradient: ['#38BDF8', '#0284C7'] },
  { id: 'pack-30', tests: 30, price: 59, emoji: '🏆', gradient: ['#FB923C', '#EA580C'], badge: 'הכי משתלם' },
];

/** Where a parent buys more games. Payment is not connected yet, so buying only shows a notice. */
export default function Shop() {
  const router = useRouter();
  const [notice, setNotice] = useState(false);

  return (
    <Background>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={[styles.header, styles.wide]}>
          <View style={{ flex: 1 }} />
          <Button title="סגירה ✕" variant="soft" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
        <ScrollView contentContainerStyle={[styles.content, styles.wide]}>
          <View style={styles.hero}>
            <Mascot size={88} />
            <Text style={styles.title}>עוד מבחנים</Text>
            <Text style={styles.subtitle}>בוחרים חבילה, וממשיכים ליצור משחקים לכל מבחן שמגיע.</Text>
          </View>

          {PACKS.map((p) => (
            <View key={p.id} style={[styles.pack, shadow]}>
              <LinearGradient colors={p.gradient} style={styles.packTop}>
                <View style={styles.tile}>
                  <Text style={styles.tileEmoji}>{p.emoji}</Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.packTitle, rtl]}>{p.tests} מבחנים</Text>
                  <Text style={[styles.packMeta, rtl]}>{Number((p.price / p.tests).toFixed(1))} ₪ למבחן</Text>
                </View>
                {p.badge && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>⭐ {p.badge}</Text>
                  </View>
                )}
              </LinearGradient>
              <View style={styles.packBottom}>
                <Text style={[styles.price, rtl]}>{p.price} ₪</Text>
                <Button title="לקנייה" variant="go" big onPress={() => setNotice(true)} />
              </View>
            </View>
          ))}

          {notice && (
            <View style={[cardStyle, styles.notice]}>
              <Text style={[rtl, styles.noticeText]}>התשלום ייפתח בקרוב 🙏</Text>
            </View>
          )}
          <Text style={styles.small}>תשלום חד-פעמי, בלי מנוי. המבחנים שקניתם נשארים שלכם.</Text>
        </ScrollView>
      </SafeAreaView>
    </Background>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  header: { flexDirection: 'row-reverse', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10 },
  content: { padding: 16, gap: 16 },
  hero: { alignItems: 'center', gap: 6, marginBottom: 4 },
  title: { fontSize: 28, fontFamily: font.extraBold, color: colors.text },
  subtitle: { fontSize: 15, lineHeight: 22, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  pack: { backgroundColor: colors.card, borderRadius: 24 },
  packTop: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 16, borderRadius: 24 },
  tile: { width: 60, height: 60, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' },
  tileEmoji: { fontSize: 32 },
  packTitle: { fontSize: 22, fontFamily: font.bold, color: '#fff' },
  packMeta: { fontSize: 14, fontFamily: font.medium, color: 'rgba(255,255,255,0.92)' },
  badge: { backgroundColor: 'rgba(255,255,255,0.28)', borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 6 },
  badgeText: { fontSize: 13, fontFamily: font.medium, color: '#fff' },
  packBottom: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', padding: 14 },
  price: { fontSize: 26, fontFamily: font.extraBold, color: colors.text },
  notice: { padding: 14 },
  noticeText: { fontSize: 15, fontFamily: font.medium, color: colors.text, textAlign: 'center' },
  small: { fontSize: 13, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
});
