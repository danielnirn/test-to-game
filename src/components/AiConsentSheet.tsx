import { useRouter } from 'expo-router';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, colors, font, Mascot, rtl } from './ui';

/** What the parent is told before anything goes to the AI: what is sent, to whom, and why. */
export const AI_CONSENT_POINTS: [string, string][] = [
  ['מה נשלח', 'הטקסט שתכתבו בצ\'אט, הכיתה שבחרתם, ותמונות שתצרפו (למשל דף עבודה).'],
  ['למי', 'ל-Claude, שירות בינה מלאכותית של חברת Anthropic, דרך השרת שלנו.'],
  ['למה', 'רק כדי ליצור את המשחק. התמונות ושיחת הצ\'אט לא נשמרות אצלנו, ו-Anthropic לא מאמנת עליהן מודלים.'],
];

/**
 * Asks, once, for permission to send the parent's words and photos to the AI (App Store guideline 5.1.2(i)).
 * Nothing is sent until the parent agrees; "not now" leaves what they wrote in place.
 */
export function AiConsentSheet({ visible, onAgree, onDecline }: { visible: boolean; onAgree: () => void; onDecline: () => void }) {
  const router = useRouter();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDecline}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={{ gap: 12 }}>
            <View style={styles.head}>
              <Mascot size={64} />
              <Text style={[styles.title, rtl, { flex: 1 }]} accessibilityRole="header">
                לפני שיוצרים משחק: שליחה לבינה מלאכותית
              </Text>
            </View>
            <Text style={[styles.body, rtl]}>כדי להפוך את החומר למשחק, אנחנו צריכים את אישורכם לשלוח אותו לעיבוד:</Text>
            {AI_CONSENT_POINTS.map(([label, text]) => (
              <View key={label} style={styles.point}>
                <Text style={[styles.label, rtl]}>{label}</Text>
                <Text style={[styles.body, rtl]}>{text}</Text>
              </View>
            ))}
            <Text style={[styles.tip, rtl]}>💡 אל תשלחו פרטים מזהים של הילד, כמו שם מלא, תעודת זהות או תמונת פנים.</Text>
            <Pressable
              accessibilityRole="link"
              onPress={() => {
                onDecline();
                router.push('/privacy');
              }}>
              <Text style={styles.link}>למדיניות הפרטיות המלאה</Text>
            </Pressable>
          </ScrollView>
          <Button title="מאשר/ת, אפשר לשלוח" variant="go" big onPress={onAgree} />
          <Button title="לא עכשיו" variant="soft" big onPress={onDecline} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30,27,75,0.55)', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 600, maxHeight: '90%', alignSelf: 'center', backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 26, gap: 10 },
  head: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  title: { fontSize: 20, lineHeight: 26, fontFamily: font.black, color: colors.text },
  point: { backgroundColor: '#F5F3FF', borderRadius: 16, padding: 12, gap: 2 },
  label: { fontSize: 14, fontFamily: font.extraBold, color: colors.blue },
  body: { fontSize: 15, lineHeight: 22, fontFamily: font.regular, color: colors.text },
  tip: { fontSize: 14, lineHeight: 21, fontFamily: font.medium, color: colors.yellowInk, backgroundColor: '#FFF4D6', borderRadius: 14, padding: 12 },
  link: { fontSize: 14, fontFamily: font.bold, color: colors.blue, textAlign: 'center', textDecorationLine: 'underline' },
});
