import { useRouter } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PolicySection } from '../lib/privacyPolicy';
import { Background, cardStyle, colors, font, IconButton, rtl } from './ui';

/** A page of text in cards, for the privacy policy and the help page. Open to everyone, signed in or not. */
export function InfoPage({ title, updated, intro, sections, email, children }: {
  title: string;
  updated?: string;
  intro?: string;
  sections: PolicySection[];
  /** Shown at the bottom as a mail link. */
  email: string;
  /** Extra content after the intro, before the sections. */
  children?: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <Background>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={[styles.header, styles.wide]}>
          <IconButton icon="close" label="סגירה" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
        <ScrollView contentContainerStyle={[styles.content, styles.wide]}>
          <Text style={[styles.title, rtl]} accessibilityRole="header">
            {title}
          </Text>
          {updated && <Text style={[styles.updated, rtl]}>עודכנה לאחרונה: {updated}</Text>}
          {intro && <Text style={[styles.body, rtl]}>{intro}</Text>}
          {children}

          {sections.map((section) => (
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

          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(`mailto:${email}`).catch(() => {})} style={styles.mail}>
            <Text style={styles.mailText}>{email}</Text>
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
