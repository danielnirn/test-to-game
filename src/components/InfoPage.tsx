import { useRouter } from 'expo-router';
import { ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PolicySection } from '../lib/privacyPolicy';
import { Background, cardStyle, colors, font, IconButton, LinkButton, rtl, ScreenHeader } from './ui';

/** A page of text in cards, for the privacy policy and the help page. Open to everyone, signed in or not. */
export function InfoPage({ title, updated, intro, sections, email, children }: {
  title: string;
  updated?: string;
  intro?: string;
  sections: PolicySection[];
  /** Shown at the bottom as a mail link. */
  email: string;
  /** Extra content after the intro, before the sections. */
  children?: ReactNode;
}) {
  const router = useRouter();
  return (
    <Background>
      <ScreenHeader title={title}>
        <IconButton icon="close" label="סגירה" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </ScreenHeader>
      <ScrollView contentContainerStyle={styles.content}>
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
        <LinkButton title={email} onPress={() => Linking.openURL(`mailto:${email}`).catch(() => {})} />
      </ScrollView>
    </Background>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 40, gap: 14, width: '100%', maxWidth: 600, alignSelf: 'center' },
  updated: { fontSize: 14, fontFamily: font.medium, color: colors.muted },
  card: { padding: 16, gap: 10 },
  heading: { fontSize: 19, lineHeight: 26, fontFamily: font.extraBold, color: colors.text },
  body: { fontSize: 16, lineHeight: 25, fontFamily: font.regular, color: colors.text },
  item: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 10 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.blue, marginTop: 9 },
});
