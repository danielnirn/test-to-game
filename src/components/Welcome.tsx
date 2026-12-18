import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, colors, font, Icon, IconName, Mascot, rtl, Sheet } from './ui';

const SEEN_KEY = 'ttg.welcomed';

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'camera', title: 'בוחרים נושא', text: 'מצלמים דף עבודה או כותבים מה לתרגל.' },
  { icon: 'check', title: 'בודקים את השאלות', text: 'אפשר לבקש שינויים ולבחור עולם.' },
  { icon: 'play', title: 'יוצאים לדרך', text: 'משחקים כאן או שולחים קישור לילד.' },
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
    <Sheet
      visible={open}
      modal
      onClose={close}
      footer={
        <View style={styles.footer}>
          <Button title="מתחילים" variant="create" big onPress={close} />
        </View>
      }>
      <View style={styles.head}>
        <Mascot size={104} />
        <Text accessibilityRole="header" style={styles.title}>ברוכים הבאים!</Text>
        <Text style={styles.subtitle}>בואו נכין יחד את המשחק הראשון.</Text>
      </View>
      {STEPS.map((s) => (
        <View key={s.icon} style={styles.step}>
          <View style={styles.stepIcon}>
            <Icon name={s.icon} size={22} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.stepTitle, rtl]}>{s.title}</Text>
            <Text style={[styles.small, rtl]}>{s.text}</Text>
          </View>
        </View>
      ))}
      <Text style={[styles.small, rtl]}>הכנת המשחק לוקחת בדרך כלל דקה או שתיים.</Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: 8 },
  title: { fontFamily: font.black, fontSize: 28, lineHeight: 35, letterSpacing: -0.6, color: colors.text, textAlign: 'center' },
  subtitle: { fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: colors.muted, textAlign: 'center' },
  step: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  stepIcon: { width: 48, height: 52, borderRadius: 14, backgroundColor: colors.blueSoft, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontFamily: font.bold, fontSize: 17, lineHeight: 25, color: colors.text },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: colors.muted },
  footer: { paddingHorizontal: 20 },
});
