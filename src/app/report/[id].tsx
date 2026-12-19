import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Background, cardStyle, colors, font, IconButton, rtl, ScreenHeader } from '../../components/ui';
import { ltrMath } from '../../lib/bidi';
import { Attempt, isWeak, summarize } from '../../lib/report';
import { store } from '../../lib/store';
import { Test } from '../../lib/types';

function when(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()}.${d.getMonth() + 1} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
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
      <ScreenHeader title="דוח תוצאות" back={<IconButton icon="back" label="חזרה" onPress={() => (router.canGoBack() ? router.back() : router.replace('/mine'))} />} />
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
          <View>
            <Text style={[styles.name, rtl]}>{ltrMath(test?.title ?? '')}</Text>
            <Text style={[styles.hint, rtl]}>{[players(attempts), attempts.length === 1 ? 'משחק אחד' : `${attempts.length} משחקים`].filter(Boolean).join(' · ')}</Text>
          </View>
          <View style={[cardStyle, styles.card]}>
            <View style={styles.stats}>
              <Stat value={`${accuracy(attempts)}%`} label="נכונות בניסיון הראשון" />
              <Stat value={best(attempts)} label="שיא אישי" />
            </View>
            {!detailed ? (
              <Text style={[styles.note, rtl]}>המשחק הזה נוצר לפני שנוסף הדוח המפורט, ולכן מוצגים רק הציונים.</Text>
            ) : weak.length === 0 ? (
              <View style={[styles.wash, { backgroundColor: colors.okSoft }]}>
                <Text style={[styles.washText, rtl, { color: colors.green }]}>כל הכבוד! אין נושא שדורש חיזוק מיוחד.</Text>
              </View>
            ) : (
              <View style={styles.wash}>
                <Text style={[styles.washText, rtl]}>כדאי לחזק: {weak.map((t) => ltrMath(t.topic)).join(', ')}</Text>
              </View>
            )}
          </View>

          {detailed && (
            <View style={[cardStyle, styles.card]}>
              <Text style={[styles.section, rtl]}>הצלחה לפי נושא</Text>
              {report.topics.map((t) => (
                <View key={t.topic} style={styles.topic}>
                  <View style={styles.topicRow}>
                    <Text style={[styles.topicName, rtl]}>{ltrMath(t.topic)}</Text>
                    <Text style={styles.topicCount}>
                      {t.correct}/{t.total}
                    </Text>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${Math.round((t.correct / t.total) * 100)}%`, backgroundColor: isWeak(t) ? colors.yellowDark : colors.green }]} />
                  </View>
                </View>
              ))}
            </View>
          )}

          {report.hard.length > 0 && (
            <View style={[cardStyle, styles.card]}>
              <Text style={[styles.section, rtl]}>שאלות שכדאי לתרגל</Text>
              {report.hard.map((q) => (
                <View key={q.q} style={{ gap: 2 }}>
                  <Text style={[styles.question, rtl]}>{ltrMath(q.q)}</Text>
                  <Text style={[styles.hint, rtl]}>
                    {q.wrong === 1 ? 'טעות אחת' : `${q.wrong} טעויות`}
                    {q.given && q.right && (
                      <>
                        {' · '}ענו {ltrMath(q.given)}
                        {' · '}
                        <Text style={{ color: colors.green, fontFamily: font.bold }}>נכון {ltrMath(q.right)}</Text>
                      </>
                    )}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={[cardStyle, styles.card]}>
            <Text style={[styles.section, rtl]}>היסטוריית משחקים</Text>
            {attempts.map((a) => (
              <View key={a.id} style={styles.topicRow}>
                <Text style={[styles.topicName, rtl]}>
                  {a.playerName} · {when(a.createdAt)}
                </Text>
                <Text style={styles.topicCount}>
                  {a.score}/{a.total}
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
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

/** Who played, by name, each once. */
function players(attempts: Attempt[]): string {
  return [...new Set(attempts.map((a) => a.playerName))].join(', ');
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  content: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 32, gap: 16 },
  stats: { flexDirection: 'row-reverse', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 17, lineHeight: 25, fontFamily: font.bold, color: colors.text },
  wash: { backgroundColor: '#FFF0C8', borderRadius: 14, padding: 13 },
  washText: { fontSize: 16, lineHeight: 24, fontFamily: font.bold, color: '#774900' },
  question: { fontSize: 16, lineHeight: 23, fontFamily: font.bold, color: colors.text },
  statValue: { fontSize: 32, lineHeight: 40, fontFamily: font.black, color: colors.text, textAlign: 'right' },
  statLabel: { fontSize: 14, fontFamily: font.regular, color: colors.muted, textAlign: 'right' },
  alone: { width: 'auto', marginHorizontal: 18 },
  card: { padding: 16, gap: 12 },
  section: { fontSize: 21, lineHeight: 28, fontFamily: font.bold, color: colors.text },
  hint: { fontSize: 14, lineHeight: 21, fontFamily: font.regular, color: colors.muted },
  note: { fontSize: 15, lineHeight: 22, fontFamily: font.regular, color: colors.muted, padding: 4 },
  topic: { gap: 8 },
  topicRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  topicName: { flex: 1, fontSize: 16, lineHeight: 23, fontFamily: font.regular, color: colors.text },
  topicCount: { fontSize: 16, fontFamily: font.regular, color: colors.text },
  track: { height: 12, borderRadius: 10, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.off, flexDirection: 'row-reverse', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 8 },
});
