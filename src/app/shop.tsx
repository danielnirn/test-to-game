import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeedbackGift } from '../components/FeedbackForm';
import { Background, cardStyle, colors, edge, font, Icon, IconButton, Mascot, rtl } from '../components/ui';
import { canBuyPacks, PACKS } from '../lib/packs';
import { store } from '../lib/store';

/** Where the web version of the app lives, for PayPal's return link from the native app. */
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'https://hatzilu.app';

function shopUrl(): string {
  // On the web, this screen's own address: it has the site's base path on GitHub Pages and none locally.
  return Platform.OS === 'web' ? window.location.origin + window.location.pathname : `${WEB_URL}/shop`;
}

const PERKS = ['כל העולמות וכל סוגי המשחק', 'דוח התקדמות אחרי כל משחק', 'שליחה לכמה ילדים בלי הגבלה'];

/** The iPhone and iPad app sells nothing (see canBuyPacks), so a link that reaches the shop there goes home. */
export default function ShopScreen() {
  return canBuyPacks() ? <Shop /> : <Redirect href="/" />;
}

/** Where a parent buys more games, paying on PayPal's page; PayPal sends them back here with the order. */
function Shop() {
  const router = useRouter();
  const { token, cancelled } = useLocalSearchParams<{ token?: string; cancelled?: string }>();
  const [notice, setNotice] = useState<{ text: string; ok?: boolean } | null>(null);
  /** The pack being opened on PayPal, or 'finish' while taking a payment PayPal sent back. */
  const [busy, setBusy] = useState<string | null>(token && !cancelled ? 'finish' : null);
  const handled = useRef<string | null>(null);

  // Back from PayPal: take the payment once. A refresh asks again, and the server credits an order only once.
  useEffect(() => {
    if (!token || handled.current === token) return;
    handled.current = token;
    (cancelled ? Promise.resolve(null) : store.finishPurchase(token))
      .then((tests) =>
        setNotice(
          tests === null
            ? { text: 'התשלום בוטל, לא חויבתם.' }
            : { ok: true, text: tests ? `תודה! נוספו ${tests} משחקים למכסה שלכם 🎉` : 'התשלום הזה כבר נקלט 👍' },
        ),
      )
      .catch((e) => setNotice({ text: e instanceof Error ? e.message : 'אישור התשלום נכשל' }))
      .finally(() => setBusy(null));
  }, [token, cancelled]);

  async function buy(packId: string) {
    setNotice(null);
    setBusy(packId);
    try {
      const url = await store.startPurchase(packId, shopUrl());
      if (Platform.OS === 'web') window.location.assign(url);
      else await Linking.openURL(url);
    } catch (e) {
      setNotice({ text: e instanceof Error ? e.message : 'פתיחת התשלום נכשלה' });
    }
    setBusy(null);
  }

  return (
    <Background>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={[styles.header, styles.wide]}>
          <IconButton icon="close" label="סגירה" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
        <ScrollView contentContainerStyle={[styles.content, styles.wide]}>
          <View style={styles.hero}>
            <Mascot size={110} />
            <Text style={styles.title}>עוד משחקים</Text>
            <Text style={styles.subtitle}>בוחרים חבילה, וממשיכים ליצור משחקים לכל נושא שצריך לתרגל.</Text>
          </View>

          <FeedbackGift />
          {busy === 'finish' && <ActivityIndicator color={colors.blue} />}
          {notice && (
            <View style={[cardStyle, styles.notice, notice.ok && { backgroundColor: '#E7F8EE' }]}>
              <Text style={[rtl, styles.noticeText]}>{notice.text}</Text>
            </View>
          )}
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
                  <Text style={[styles.packTitle, rtl, hot && { color: '#fff' }]}>{p.tests} משחקים</Text>
                  <Text style={[styles.packMeta, rtl, hot && { color: 'rgba(255,255,255,0.92)' }]}>{Number((p.price / p.tests).toFixed(1))} ₪ למשחק</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`קנייה של ${p.tests} משחקים ב-${p.price} ₪`} disabled={!!busy} onPress={() => buy(p.id)} style={[styles.price, edge(colors.yellowDark, 5)]}>
                  {busy === p.id ? <ActivityIndicator color={colors.yellowInk} /> : <Text style={styles.priceText}>{p.price} ₪</Text>}
                </Pressable>
              </View>
            );
          })}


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
          <Text style={styles.small}>תשלום חד-פעמי ב-PayPal, בלי מנוי. המשחקים שקניתם נשארים שלכם.</Text>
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
