import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button, colors, font, LinkButton, rtl, Sheet } from './ui';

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
    <Sheet
      visible={visible}
      title="אפשר לשלוח לבינה מלאכותית?"
      onClose={onDecline}
      footer={
        <View style={styles.footer}>
          <Button title="מאשרים, אפשר לשלוח" variant="go" big onPress={onAgree} />
          <Button title="לא עכשיו" variant="soft" onPress={onDecline} />
        </View>
      }>
      <Text style={[styles.body, rtl]}>כדי להפוך את החומר למשחק, אנחנו צריכים את אישורכם לשלוח אותו לעיבוד:</Text>
      {AI_CONSENT_POINTS.map(([label, text]) => (
        <View key={label} style={styles.point}>
          <Text style={[styles.label, rtl]}>{label}</Text>
          <Text style={[styles.body, rtl]}>{text}</Text>
        </View>
      ))}
      <Text style={[styles.body, rtl]}>אל תשלחו פרטים מזהים של הילד, כמו שם מלא, תעודת זהות או תמונת פנים.</Text>
      <LinkButton
        title="למדיניות הפרטיות המלאה"
        onPress={() => {
          onDecline();
          router.push('/privacy');
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: 20, gap: 8 },
  point: { backgroundColor: colors.raised, borderRadius: 14, borderWidth: 3, borderColor: colors.ink, padding: 12, gap: 2 },
  label: { fontSize: 14, fontFamily: font.extraBold, color: colors.blue },
  body: { fontSize: 15, lineHeight: 22, fontFamily: font.regular, color: colors.text },
});
