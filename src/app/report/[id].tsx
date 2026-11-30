import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Background, Button, cardStyle, colors, font, rtl } from '../../components/ui';
import { ltrMath } from '../../lib/bidi';
import { Attempt, isWeak, summarize } from '../../lib/report';
import { store } from '../../lib/store';
import { Test } from '../../lib/types';

function when(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()}.${d.getMonth() + 1} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** The parent's report for one game: who played, and which topics need more practice. */
export default function ReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [test, setTest] = useState<Test | null>(null);
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.all([store.getTest(id), store.listAttempts(id)])
      .then(([t, a]) => {
        setTest(t);
        setAttempts(a);
      })
      .catch(() => setFailed(true));
  }, [id]);

  const report = useMemo(() => summarize(attempts ?? []), [attempts]);
  const weak = report.topics.filter(isWeak);
  const detailed = report.topics.length > 0;

  return (
    <Background>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={styles.header}>
          <Text style={[styles.title, rtl]} numberOfLines={2}>
            📊 {test?.title ?? 'דוח'}
          </Text>
          <Button title="סגירה ✕" variant="soft" onPress={() => (router.canGoBack() ? router.back() : router.replace('/mine'))} />
        </View>

        {failed ? (
          <Text style={[styles.note, rtl]}>טעינת הדוח נכשלה.</Text>
        ) : !attempts ? (
          <ActivityIndicator size="large" color={colors.blue} style={{ marginTop: 40 }} />
        ) : attempts.length === 0 ? (
          <View style={[cardStyle, styles.card, styles.wide]}>
            <Text style={[styles.note, rtl]}>
              עדיין אין תוצאות. שלחו לילד קישור למשחק מהמסך &quot;המבחנים שלי&quot;, או שחקו יחד במכשיר הזה, והתוצאות יופיעו כאן.
            </Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={[styles.content, styles.wide]}>
            <View style={[cardStyle, styles.card]}>
              <Text style={[styles.section, rtl]}>{weak.length > 0 ? '💪 כדאי לחזק' : '🎉 כל הכבוד!'}</Text>
              {!detailed ? (
                <Text style={[styles.note, rtl]}>המשחק הזה נוצר לפני שנוסף הדוח המפורט, ולכן מוצגים רק הציונים.</Text>
              ) : weak.length === 0 ? (
                <Text style={[styles.note, rtl]}>אין נושא שדורש חיזוק מיוחד.</Text>
              ) : (
                weak.map((t) => (
                  <Text key={t.topic} style={[styles.weak, rtl]}>
                    {ltrMath(t.topic)}
                  </Text>
                ))
              )}
            </View>

            {detailed && (
              <View style={[cardStyle, styles.card]}>
                <Text style={[styles.section, rtl]}>לפי נושא</Text>
                <Text style={[styles.hint, rtl]}>כמה שאלות נענו נכון בניסיון הראשון</Text>
                {report.topics.map((t) => (
                  <View key={t.topic} style={styles.topic}>
                    <View style={styles.topicRow}>
                      <Text style={[styles.topicName, rtl]}>{ltrMath(t.topic)}</Text>
                      <Text style={styles.topicCount}>
                        {t.correct}/{t.total}
                      </Text>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${Math.round((t.correct / t.total) * 100)}%`, backgroundColor: isWeak(t) ? colors.orange : colors.green }]} />
                    </View>
                  </View>
                ))}
              </View>
            )}

            {report.hard.length > 0 && (
              <View style={[cardStyle, styles.card]}>
                <Text style={[styles.section, rtl]}>שאלות שהיו קשות</Text>
                {report.hard.map((q) => (
                  <View key={q.q} style={styles.topicRow}>
                    <Text style={[styles.topicName, rtl]}>{ltrMath(q.q)}</Text>
                    <Text style={styles.topicCount}>
                      טעות {q.wrong}/{q.asked}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            <View style={[cardStyle, styles.card]}>
              <Text style={[styles.section, rtl]}>מי שיחק</Text>
              {attempts.map((a) => (
                <View key={a.id} style={styles.topicRow}>
                  <Text style={[styles.topicName, rtl]}>
                    {a.playerName} · {when(a.createdAt)}
                  </Text>
                  <Text style={styles.topicCount}>
                    ⭐ {a.score}/{a.total}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    </Background>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, width: '100%', maxWidth: 600, alignSelf: 'center' },
  title: { flex: 1, fontSize: 20, fontFamily: font.bold, color: colors.text },
  content: { padding: 16, gap: 14 },
  card: { padding: 16, gap: 10, marginHorizontal: 0 },
  section: { fontSize: 17, fontFamily: font.bold, color: colors.text },
  hint: { fontSize: 13, fontFamily: font.regular, color: colors.muted },
  note: { fontSize: 15, lineHeight: 22, fontFamily: font.regular, color: colors.muted, padding: 4 },
  weak: { fontSize: 16, fontFamily: font.medium, color: colors.text, backgroundColor: '#FFF1E0', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, overflow: 'hidden' },
  topic: { gap: 6 },
  topicRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  topicName: { flex: 1, fontSize: 15, lineHeight: 21, fontFamily: font.regular, color: colors.text },
  topicCount: { fontSize: 14, fontFamily: font.medium, color: colors.muted },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.border, flexDirection: 'row-reverse', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
});
