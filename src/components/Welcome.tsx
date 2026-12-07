import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, cardStyle, colors, font, Icon, IconName, Mascot, rtl } from './ui';

const SEEN_KEY = 'ttg.welcomed';

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'camera', title: 'מספרים מה רוצים לתרגל', text: 'חומר למבחן, או סתם נושא שרוצים לחזק. אפשר גם לצלם דף עבודה.' },
  { icon: 'check', title: 'מאשרים את השאלות', text: 'מקבלים הצעה לשאלות, ואפשר לבקש שינויים עד שזה מתאים.' },
  { icon: 'play', title: 'הילד משחק ולומד', text: 'בטלפון שלכם או בשלו, ואתם מקבלים דוח שמראה איפה כדאי לחזק.' },
];

/** Explains the app to a parent, once, the first time they enter. */
export function Welcome() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(SEEN_KEY).then((seen) => setOpen(!seen), () => {});
  }, []);

  function close() {
    setOpen(false);
    AsyncStorage.setItem(SEEN_KEY, '1').catch(() => {});
  }

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={[cardStyle, styles.sheet]}>
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.head}>
              <Mascot size={84} />
              <Text style={styles.title}>ברוכים הבאים</Text>
              <Text style={styles.subtitle}>הופכים חומר לימודי למשחק שהילד רוצה לשחק</Text>
            </View>

            {STEPS.map((s, i) => (
              <View key={i} style={styles.step}>
                <View style={styles.stepIcon}>
                  <Icon name={s.icon} size={24} color={colors.text} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.stepTitle, rtl]}>{s.title}</Text>
                  <Text style={[styles.stepText, rtl]}>{s.text}</Text>
                </View>
              </View>
            ))}

            <View style={styles.patience}>
              <Text style={[styles.patienceText, rtl]}>
                <Text style={{ fontFamily: font.bold }}>קצת סבלנות: </Text>
                בניית משחק לוקחת דקה או שתיים. אנחנו בונים אותו במיוחד בשבילכם, שווה לחכות.
              </Text>
            </View>

            <Button title="יאללה, מתחילים" icon="play" variant="go" big onPress={close} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(31,27,22,0.5)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  sheet: { width: '100%', maxWidth: 440, maxHeight: '100%', borderRadius: 28, overflow: 'hidden' },
  content: { padding: 20, gap: 14 },
  head: { alignItems: 'center', gap: 4 },
  title: { fontFamily: font.extraBold, fontSize: 26, color: colors.text, textAlign: 'center' },
  subtitle: { fontFamily: font.medium, fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center' },
  step: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  stepIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.blueSoft, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontFamily: font.bold, fontSize: 16, color: colors.text },
  stepText: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.muted },
  patience: { backgroundColor: '#FFF4E0', borderRadius: 18, borderWidth: 1, borderColor: '#FBD38D', padding: 12 },
  patienceText: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: colors.text },
});
