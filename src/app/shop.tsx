import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeedbackGift } from '../components/FeedbackForm';
import { Background, cardStyle, colors, edge, font, Icon, IconButton, Mascot, rtl } from '../components/ui';
import { applePrices, buyApplePack, onAppleResult } from '../lib/applePurchases';
import { useAuth } from '../lib/auth';
import { PACKS, paysWithApple } from '../lib/packs';
import { store } from '../lib/store';

/** Where the web version of the app lives, for PayPal's return link from the native app. */
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'https://hatzilu.app';

function shopUrl(): string {
  // On the web, this screen's own address: it has the site's base path on GitHub Pages and none locally.
  return Platform.OS === 'web' ? window.location.origin + window.location.pathname : `${WEB_URL}/shop`;
}

const PERKS = ['כל העולמות וכל סוגי המשחק', 'דוח התקדמות אחרי כל משחק', 'שליחה לכמה ילדים בלי הגבלה'];

/** On iPhone and iPad packs are sold through Apple; everywhere else through PayPal (see paysWithApple). */
const APPLE = paysWithApple();

/**
 * Where a parent buys more games. On the web and Android they pay on PayPal's page, and PayPal sends them back here
 * with the order. On iPhone and iPad they pay with Apple's payment sheet, at the price set in App Store Connect.
 */
export default function Shop() {
  const router = useRouter();
  const { user, demoMode } = useAuth();
  /** Apple's price for each pack, in the parent's own currency; undefined until the App Store answers. */
  const [prices, setPrices] = useState<Record<string, string> | undefined>(APPLE ? undefined : {});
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

  // Apple's prices, and what happened to a purchase (credited, cancelled or failed), arrive from the App Store.
  useEffect(() => {
    if (!APPLE) return;
    applePrices().then(setPrices, () => setPrices({}));
    return onAppleResult((result) => {
      setBusy(null);
      if (result.kind === 'credited') setNotice({ ok: true, text: result.tests ? `תודה! נוספו ${result.tests} משחקים למכסה שלכם 🎉` : 'התשלום הזה כבר נקלט 👍' });
      else if (result.kind === 'failed') setNotice({ text: result.message });
    });
  }, []);

  async function buy(packId: string) {
    setNotice(null);
    if (APPLE) {
      if (demoMode || !user) return setNotice({ text: 'במצב דמו אין תשלום' });
      setBusy(packId);
      // Apple's sheet takes over; the result comes back through onAppleResult above.
      return buyApplePack(packId, user.id).catch(() => {
        setBusy(null);
        setNotice({ text: 'פתיחת התשלום נכשלה, נסו שוב' });
      });
    }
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
          {APPLE && prices === undefined && <ActivityIndicator color={colors.blue} />}
          {APPLE && prices && Object.keys(prices).length === 0 && (
            <View style={[cardStyle, styles.notice]}>
              <Text style={[rtl, styles.noticeText]}>החבילות לא זמינות כרגע. נסו שוב מאוחר יותר.</Text>
            </View>
          )}
          {PACKS.map((p) => {
            // On iPhone and iPad, only packs the App Store offers, at its price in the parent's currency.
            const price = APPLE ? prices?.[p.id] : `${p.price} ₪`;
            if (!price) return null;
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
                  {!APPLE && <Text style={[styles.packMeta, rtl, hot && { color: 'rgba(255,255,255,0.92)' }]}>{Number((p.price / p.tests).toFixed(1))} ₪ למשחק</Text>}
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`קנייה של ${p.tests} משחקים ב-${price}`} disabled={!!busy} onPress={() => buy(p.id)} style={[styles.price, edge(colors.yellowDark, 5)]}>
                  {busy === p.id ? <ActivityIndicator color={colors.yellowInk} /> : <Text style={styles.priceText}>{price}</Text>}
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
          <Text style={styles.small}>
            {APPLE ? 'תשלום חד-פעמי דרך Apple, בלי מנוי.' : 'תשלום חד-פעמי ב-PayPal, בלי מנוי.'} המשחקים שקניתם נשארים שלכם.
          </Text>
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
