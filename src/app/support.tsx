import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { InfoPage } from '../components/InfoPage';
import { colors, font } from '../components/ui';
import { SUPPORT, SUPPORT_EMAIL, SUPPORT_INTRO } from '../lib/supportPage';

/** Help and contact: the support address given to the App Store. Open to everyone, signed in or not. */
export default function Support() {
  const router = useRouter();
  return (
    <InfoPage title="עזרה ויצירת קשר" intro={SUPPORT_INTRO} sections={SUPPORT} email={SUPPORT_EMAIL}>
      <Pressable accessibilityRole="link" onPress={() => router.push('/privacy')}>
        <Text style={styles.link}>למדיניות הפרטיות</Text>
      </Pressable>
    </InfoPage>
  );
}

const styles = StyleSheet.create({
  link: { fontSize: 15, fontFamily: font.bold, color: colors.blue, textDecorationLine: 'underline', textAlign: 'right' },
});
