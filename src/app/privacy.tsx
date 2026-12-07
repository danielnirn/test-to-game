import { useRouter } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Background, cardStyle, colors, font, IconButton, rtl } from '../components/ui';
import { POLICY, POLICY_INTRO, PRIVACY_EMAIL, UPDATED } from '../lib/privacyPolicy';

/** The privacy policy. Open to everyone, signed in or not: app stores and parents reach it from a plain link. */
export default function Privacy() {
  const router = useRouter();
  return (
    <Background>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={[styles.header, styles.wide]}>
          <IconButton icon="close" label="סגירה" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
        <ScrollView contentContainerStyle={[styles.content, styles.wide]}>
          <Text style={[styles.title, rtl]} accessibilityRole="header">
            מדיניות פרטיות
          </Text>
          <Text style={[styles.updated, rtl]}>עודכנה לאחרונה: {UPDATED}</Text>
          <Text style={[styles.body, rtl]}>{POLICY_INTRO}</Text>

          {POLICY.map((section) => (
            <View key={section.title} style={[cardStyle, styles.card]}>
              <Text style={[styles.heading, rtl]} accessibilityRole="header">
                {section.title}
              </Text>
              {section.text?.map((p) => (
                <Text key={p} style={[styles.body, rtl]}>
                  {p}
                </Text>
              ))}
              {section.items?.map((item) => (
                <View key={item} style={styles.item}>
                  <View style={styles.dot} />
                  <Text style={[styles.body, rtl, { flex: 1 }]}>{item}</Text>
                </View>
              ))}
            </View>
          ))}

          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(`mailto:${PRIVACY_EMAIL}`).catch(() => {})} style={styles.mail}>
            <Text style={styles.mailText}>{PRIVACY_EMAIL}</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Background>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%', maxWidth: 680, alignSelf: 'center' },
  header: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 14 },
  content: { padding: 20, paddingTop: 4, paddingBottom: 40, gap: 14 },
  title: { fontSize: 30, lineHeight: 36, fontFamily: font.black, color: colors.text },
  updated: { fontSize: 14, fontFamily: font.medium, color: colors.muted, marginTop: -6 },
  card: { padding: 18, gap: 10 },
  heading: { fontSize: 19, lineHeight: 25, fontFamily: font.extraBold, color: colors.text },
  body: { fontSize: 16, lineHeight: 25, fontFamily: font.regular, color: colors.text },
  item: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 10 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.blue, marginTop: 10 },
  mail: { alignItems: 'center', paddingVertical: 12 },
  mailText: { fontSize: 16, fontFamily: font.bold, color: colors.blue, textDecorationLine: 'underline' },
});
