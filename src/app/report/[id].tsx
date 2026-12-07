import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Background, cardStyle, colors, font, Icon, IconButton, rtl } from '../../components/ui';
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
          <IconButton icon="back" label="חזרה" onPress={() => (router.canGoBack() ? router.back() : router.replace('/mine'))} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, rtl]}>דוח תוצאות</Text>
            <Text style={[styles.hint, rtl]} numberOfLines={1}>
              {ltrMath(test?.title ?? '')}
            </Text>
          </View>
        </View>

        {failed ? (
          <Text style={[styles.note, rtl]}>טעינת הדוח נכשלה.</Text>
        ) : !attempts ? (
          <ActivityIndicator size="large" color={colors.blue} style={{ marginTop: 40 }} />
        ) : attempts.length === 0 ? (
          <View style={[cardStyle, styles.card, styles.wide, styles.alone]}>
            <Text style={[styles.note, rtl]}>
              עדיין אין תוצאות. שלחו לילד קישור למשחק מהמסך &quot;המשחקים שלי&quot;, או שחקו יחד במכשיר הזה, והתוצאות יופיעו כאן.
            </Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={[styles.content, styles.wide]}>
            <View style={styles.stats}>
              <Stat value={`${accuracy(attempts)}%`} label="תשובות נכונות" color={colors.green} />
              <Stat value={best(attempts)} label="הציון הכי טוב" color="#B87400" />
              <Stat value={String(attempts.length)} label="משחקים" color={colors.blue} />
            </View>
            <View style={[cardStyle, styles.card]}>
              <Text style={[styles.section, rtl]}>{weak.length > 0 ? 'כדאי לחזק' : 'כל הכבוד'}</Text>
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
                      <View style={[styles.fill, { width: `${Math.round((t.correct / t.total) * 100)}%`, backgroundColor: isWeak(t) ? '#FF9F43' : colors.green }]} />
                    </View>
                  </View>
                ))}
              </View>
            )}

            {report.hard.length > 0 && (
              <View style={[cardStyle, styles.card]}>
                <Text style={[styles.section, rtl]}>שאלות שהיו קשות</Text>
                {report.hard.map((q) => (
                  <View key={q.q} style={[styles.hard, { gap: 4 }]}>
                    <View style={styles.topicRow}>
                      <Text style={[styles.topicName, rtl, { fontFamily: font.bold }]}>{ltrMath(q.q)}</Text>
                      <Text style={styles.topicCount}>
                        טעות {q.wrong}/{q.asked}
                      </Text>
                    </View>
                    {q.given && q.right && (
                      <Text style={[styles.topicCount, rtl]}>
                        ענו <Text style={{ color: colors.orange, fontFamily: font.bold }}>{ltrMath(q.given)}</Text>
                        {' · '}נכון <Text style={{ color: colors.greenDark, fontFamily: font.bold }}>{ltrMath(q.right)}</Text>
                      </Text>
                    )}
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
                  <View style={styles.scoreRow}>
                    <Icon name="star" size={14} />
                    <Text style={styles.topicCount}>
                      {a.score}/{a.total}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    </Background>
  );
}

/** Share of right answers over every play, in percent. */
function accuracy(attempts: Attempt[]): number {
  const total = attempts.reduce((n, a) => n + a.total, 0);
  return total ? Math.round((attempts.reduce((n, a) => n + a.score, 0) / total) * 100) : 0;
}

function best(attempts: Attempt[]): string {
  const top = attempts.reduce((b, a) => (a.score / a.total > b.score / b.total ? a : b), attempts[0]);
  return `${top.score}/${top.total}`;
}

function Stat({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <View style={[cardStyle, styles.stat]}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 14, width: '100%', maxWidth: 600, alignSelf: 'center' },
  title: { fontSize: 22, fontFamily: font.extraBold, color: colors.text },
  content: { padding: 20, paddingTop: 4, gap: 14 },
  stats: { flexDirection: 'row-reverse', gap: 8 },
  stat: { flex: 1, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' },
  statValue: { fontSize: 24, fontFamily: font.extraBold },
  statLabel: { fontSize: 13, fontFamily: font.regular, color: colors.muted, textAlign: 'center' },
  alone: { width: 'auto', marginHorizontal: 20 },
  hard: { backgroundColor: '#FFF4EC', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 },
  card: { padding: 16, gap: 10, marginHorizontal: 0 },
  section: { fontSize: 17, fontFamily: font.bold, color: colors.text },
  hint: { fontSize: 13, fontFamily: font.regular, color: colors.muted },
  note: { fontSize: 15, lineHeight: 22, fontFamily: font.regular, color: colors.muted, padding: 4 },
  weak: { fontSize: 16, fontFamily: font.bold, color: colors.text, backgroundColor: '#FFF4EC', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, overflow: 'hidden' },
  topic: { gap: 6 },
  topicRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  topicName: { flex: 1, fontSize: 15, lineHeight: 21, fontFamily: font.regular, color: colors.text },
  topicCount: { fontSize: 14, fontFamily: font.medium, color: colors.muted },
  scoreRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4 },
  track: { height: 12, borderRadius: 6, backgroundColor: colors.bgTop, flexDirection: 'row-reverse', overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6 },
});
