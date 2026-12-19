import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FeedbackGift } from '../components/FeedbackForm';
import { Background, cardStyle, colors, font, IconButton, images, rtl, pressedStyle, ScreenHeader } from '../components/ui';
import { PACKS } from '../lib/packs';
import { store } from '../lib/store';
import { useLogView } from '../lib/visits';

/** Where the web version of the app lives, for PayPal's return link from the native app. */
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? 'https://hatzilu.app';

function shopUrl(): string {
  // On the web, this screen's own address: it has the site's base path on GitHub Pages and none locally.
  return Platform.OS === 'web' ? window.location.origin + window.location.pathname : `${WEB_URL}/shop`;
}

/** Where a parent buys more games, paying on PayPal's page; PayPal sends them back here with the order. */
export default function Shop() {
  useLogView('shop');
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
            : { ok: true, text: tests ? `תודה, נוספו ${tests} משחקים למכסה שלכם` : 'התשלום הזה כבר נקלט' },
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
      <ScreenHeader title="עוד משחקים">
        <IconButton icon="close" label="סגירה" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </ScreenHeader>
      <ScrollView contentContainerStyle={[styles.content, styles.wide]}>
        <View style={styles.hero}>
          <Image source={images.tickets} style={{ width: 96, height: 96 }} resizeMode="contain" />
          <View style={{ flex: 1 }}>
            <Text style={[styles.packTitle, rtl]}>בוחרים חבילה</Text>
            <Text style={[styles.packMeta, rtl]}>תשלום חד־פעמי, בלי מנוי. המשחקים נשארים שלכם.</Text>
          </View>
        </View>

        <FeedbackGift />
        {busy === 'finish' && <ActivityIndicator color={colors.blue} />}
        {notice && (
          <View style={[cardStyle, styles.notice, notice.ok && { backgroundColor: colors.okSoft }]}>
            <Text style={[rtl, styles.noticeText]}>{notice.text}</Text>
          </View>
        )}
        {PACKS.map((p) => {
          return (
            <View key={p.id} style={[cardStyle, styles.pack, !!p.badge && styles.packBest]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.packTitle, rtl]}>{p.tests} משחקים</Text>
                <Text style={[styles.packMeta, rtl]}>
                  {p.badge ? `${p.badge} · ` : ''}
                  {(p.price / p.tests).toFixed(2)} ₪ למשחק
                </Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`קנייה של ${p.tests} משחקים ב-${p.price} ₪`} disabled={!!busy} onPress={() => buy(p.id)} style={({ pressed }) => [styles.price, pressed && pressedStyle]}>
                {busy === p.id ? <ActivityIndicator color={colors.yellowInk} /> : <Text style={styles.priceText}>{p.price} ₪</Text>}
              </Pressable>
            </View>
          );
        })}

        <View style={{ gap: 8 }}>
          <Text style={[styles.packTitle, rtl]}>בכל חבילה</Text>
          <Text style={[styles.perks, rtl]}>כל העולמות וסוגי המשחקים, דוח אחרי כל משחק ושליחה לילדים ללא הגבלה.</Text>
          <Text style={[styles.packMeta, rtl]}>תשלום חד־פעמי באמצעות PayPal</Text>
        </View>
      </ScrollView>
    </Background>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  content: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 32, gap: 14 },
  hero: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  pack: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 16 },
  packBest: { borderColor: colors.yellow, boxShadow: '0 0 16px 2px rgba(250,198,2,0.5)' },
  packTitle: { fontSize: 17, lineHeight: 25, fontFamily: font.bold, color: colors.text },
  packMeta: { fontSize: 14, lineHeight: 21, fontFamily: font.regular, color: colors.muted },
  price: { width: 92, minHeight: 48, borderRadius: 14, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.yellow, boxShadow: `inset 0 -5px 0 ${colors.yellowDark}`, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  priceText: { fontSize: 17, fontFamily: font.black, color: colors.yellowInk, writingDirection: 'rtl' },
  notice: { padding: 14 },
  noticeText: { fontSize: 15, fontFamily: font.medium, color: colors.text, textAlign: 'center' },
  perks: { fontSize: 16, lineHeight: 24, fontFamily: font.regular, color: colors.muted },
});
