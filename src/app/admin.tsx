import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Background, Button, cardStyle, colors, font, Icon, IconButton, pressedStyle, rtl, ScreenHeader } from '../components/ui';
import { DayStats, demoExtras, demoStats, demoVisits, Extras, PAGE_LABELS, parseExtras, parseStats, parseVisits, PERIODS, shortDate, summarize, summarizeVisits, Visits } from '../lib/adminStats';
import { ltrMath } from '../lib/bidi';
import { getBuiltinTest } from '../lib/builtinGames';
import { supabase } from '../lib/supabase';

/** `extras` and `visits` are null when they could not be read; the rest of the page still shows. */
type Load =
  | { state: 'loading' }
  | { state: 'denied' }
  | { state: 'failed' }
  | { state: 'ready'; days: DayStats[]; extras: Extras | null; visits: Visits | null };

async function fetchStats(days: number): Promise<Load> {
  if (!supabase) {
    const demo = demoStats(days);
    return { state: 'ready', days: demo, extras: demoExtras(demo), visits: demoVisits(demo) };
  }
  const [stats, extras, visits] = await Promise.all([
    supabase.rpc('admin_stats', { p_days: days }),
    supabase.rpc('admin_extras', { p_days: days }),
    supabase.rpc('admin_visits', { p_days: days }),
  ]);
  if (stats.error) return { state: stats.error.code === '42501' ? 'denied' : 'failed' };
  return {
    state: 'ready',
    days: parseStats(stats.data),
    extras: extras.error ? null : parseExtras(extras.data),
    visits: visits.error ? null : parseVisits(visits.data),
  };
}

/** "8.12.2026" in Israel time. */
function fullDate(iso: string): string {
  const [y, m, d] = new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }).split('-');
  return `${Number(d)}.${Number(m)}.${y}`;
}

/**
 * The owner's dashboard: sign-ups, games and use per day. Not linked from the app; admin_stats lets only admins in.
 * Web only (hatzilu.app/admin): the store apps leave it out, so app review never meets a hidden screen.
 */
export default function AdminRoute() {
  return Platform.OS === 'web' ? <Admin /> : <Redirect href="/" />;
}

function Admin() {
  const router = useRouter();
  const [period, setPeriod] = useState<number>(30);
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [picked, setPicked] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    fetchStats(period)
      .catch((): Load => ({ state: 'failed' }))
      .then((l) => live && setLoad(l));
    return () => {
      live = false;
    };
  }, [period, attempt]);

  /** Shows the spinner, then loads again for `p`. */
  function reload(p: number) {
    setLoad({ state: 'loading' });
    setPeriod(p);
    setAttempt((a) => a + 1);
  }

  const days = load.state === 'ready' ? load.days : [];
  const day = days.find((d) => d.day === picked) ?? days[days.length - 1];
  const t = summarize(days);
  const extras = load.state === 'ready' ? load.extras : null;
  const opens = extras ? extras.daily.reduce((s, d) => s + d.opens, 0) : 0;
  const visits = load.state === 'ready' ? load.visits : null;
  const v = visits && summarizeVisits(visits);
  const pct = (n: number | null) => (n === null ? '' : ` (${n}%)`);

  return (
    <Background>
      <ScreenHeader
        title="לוח ניהול"
        back={<IconButton icon="back" label="חזרה" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.segments}>
          {PERIODS.map((p) => (
            <Pressable
              key={p}
              accessibilityRole="button"
              accessibilityState={{ selected: p === period }}
              onPress={() => p !== period && reload(p)}
              style={({ pressed }) => [styles.segment, p === period && styles.segmentOn, pressed && pressedStyle]}>
              <Text style={[styles.segmentText, p === period && styles.segmentTextOn]}>{p} ימים אחרונים</Text>
            </Pressable>
          ))}
        </View>
        {!supabase && <Text style={[rtl, styles.note]}>מצב דמו: המספרים כאן לדוגמה בלבד</Text>}

        {load.state === 'loading' && <ActivityIndicator color={colors.blue} style={{ marginTop: 40 }} />}
        {load.state === 'denied' && (
          <View style={[cardStyle, styles.card]}>
            <Text style={[rtl, styles.cardTitle]}>אין גישה</Text>
            <Text style={[rtl, styles.note]}>הדף הזה פתוח רק לחשבון המנהל.</Text>
          </View>
        )}
        {load.state === 'failed' && (
          <View style={[cardStyle, styles.card]}>
            <Text style={[rtl, styles.cardTitle]}>הטעינה נכשלה</Text>
            <Button title="לנסות שוב" variant="soft" icon="refresh" onPress={() => reload(period)} />
          </View>
        )}

        {load.state === 'ready' && (
          <>
            <View style={styles.tiles}>
              <Tile label="נרשמו" value={t.signups} sub={`${t.madeGame} יצרו משחק${t.madeGamePct === null ? '' : ` (${t.madeGamePct}%)`}`} />
              <Tile label="משחקים חדשים" value={t.tests} sub={`${t.games} בניות מהמכסה היומית`} />
              <Tile label="שיחות" value={t.chats} sub={t.chatsPerGame === null ? 'עוד לא נבנו משחקים' : `${t.chatsPerGame} לכל משחק`} />
              <Tile label="ילדים סיימו משחק" value={t.attempts} />
              <Tile label="חוות דעת" value={t.feedback} sub={t.avgRating === null ? 'אין עדיין' : `ממוצע ${t.avgRating} כוכבים`} />
              <Tile label="רכישות" value={t.paid} sub={`${t.revenue} ₪`} />
            </View>

            {day && (
              <View style={[cardStyle, styles.card]}>
                <Text style={[rtl, styles.cardTitle]}>יום {shortDate(day.day)}</Text>
                <Text style={[rtl, styles.note]}>נוגעים בעמודה כדי לראות יום אחר</Text>
                <View style={styles.dayGrid}>
                  <DayFigure label="נרשמו" value={day.signups} />
                  <DayFigure label="יצרו משחק" value={day.madeGame} />
                  <DayFigure label="משחקים" value={day.tests} />
                  <DayFigure label="שיחות" value={day.chats} />
                  <DayFigure label="ילדים שיחקו" value={day.attempts} />
                  <DayFigure label="חוות דעת" value={day.feedback} />
                  <DayFigure label="רכישות" value={day.paid} />
                  <DayFigure label="הכנסה" value={`${day.revenue} ₪`} />
                </View>
              </View>
            )}

            <Chart title="נרשמו, ומתוכם יצרו משחק" days={days} value={(d) => d.signups} inner={(d) => d.madeGame} picked={day?.day} onPick={setPicked} />
            <Chart title="משחקים חדשים" days={days} value={(d) => d.tests} picked={day?.day} onPick={setPicked} />
            <Chart title="שיחות" days={days} value={(d) => d.chats} picked={day?.day} onPick={setPicked} />
            <Chart title="ילדים שסיימו משחק" days={days} value={(d) => d.attempts} picked={day?.day} onPick={setPicked} />

            {visits && v && (
              <>
                <Text style={[rtl, styles.section]}>אורחים</Text>
                <View style={styles.tiles}>
                  <Tile label="אורחים חדשים" value={v.guests} sub={`${v.guestsMadeGame} יצרו משחק${pct(v.madeGamePct)}`} />
                  <Tile label="מהם נרשמו" value={v.guestsSignedUp} sub={`מתוך האורחים${pct(v.signedUpPct)}`} />
                </View>
                <Chart
                  title="אורחים חדשים, ומתוכם נרשמו"
                  legend="החלק הכהה: מי שנרשמו"
                  days={visits.daily}
                  value={(d) => d.guests}
                  inner={(d) => d.guestsSignedUp}
                  picked={day?.day}
                  onPick={setPicked}
                />

                <Text style={[rtl, styles.section]}>ביקורים</Text>
                <View style={styles.tiles}>
                  <Tile label="מבקרים ביום" value={v.avgVisitors} sub="בממוצע, בלי ילדים מקישור" />
                  <Tile label="מסכים שנפתחו" value={v.views} />
                </View>
                <Chart title="מבקרים ביום" days={visits.daily} value={(d) => d.visitors} picked={day?.day} onPick={setPicked} />
                {visits.pages.length > 0 && (
                  <View style={[cardStyle, styles.card]}>
                    <Text style={[rtl, styles.cardTitle]}>לפי מסך</Text>
                    <Text style={[rtl, styles.note]}>פתיחות, ובסוגריים מבקרים. ילדים מקישור נספרים רק בפתיחות.</Text>
                    {visits.pages.map((p) => (
                      <View key={p.page} style={styles.row}>
                        <Text style={[rtl, styles.rowText]} numberOfLines={1}>
                          {PAGE_LABELS[p.page] ?? p.page}
                        </Text>
                        <Text style={styles.rowCount}>
                          {p.views}
                          {p.page === 'kid' ? '' : ` (${p.visitors})`}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}

            {extras && (
              <>
                <Text style={[rtl, styles.section]}>המאגר</Text>
                <View style={styles.tiles}>
                  <Tile label="משחקים שנפתחו מהמאגר" value={opens} sub={`על ידי ${extras.library.parents} הורים`} />
                  <Tile label="מההורים האלה קנו" value={extras.library.buyers} sub={`${extras.library.outOfGames} גמרו את המשחקים שלהם`} />
                </View>
                <Chart
                  title="משחקים שנפתחו מהמאגר"
                  legend="החלק הכהה: הצעה מהצ'אט במקום משחק חדש"
                  days={extras.daily}
                  value={(d) => d.opens}
                  inner={(d) => d.suggested}
                  picked={day?.day}
                  onPick={setPicked}
                />
                {extras.top.length > 0 && (
                  <View style={[cardStyle, styles.card]}>
                    <Text style={[rtl, styles.cardTitle]}>הכי נפתחו</Text>
                    {extras.top.map((g) => (
                      <View key={g.gameId} style={styles.row}>
                        <Text style={[rtl, styles.rowText]} numberOfLines={1}>
                          {ltrMath(g.title ?? getBuiltinTest(g.gameId)?.title ?? 'משחק שכבר לא במאגר')}
                        </Text>
                        <Text style={styles.rowCount}>{g.opens}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <Text style={[rtl, styles.section]}>חוות דעת ({extras.feedback.length})</Text>
                {extras.feedback.length === 0 && <Text style={[rtl, styles.note]}>לא התקבלו חוות דעת בתקופה הזו.</Text>}
                {extras.feedback.map((f, i) => (
                  <View key={`${f.createdAt}-${i}`} style={[cardStyle, styles.card, styles.feedback]}>
                    <View style={styles.chartHead}>
                      <View style={styles.stars} accessibilityLabel={`${f.rating} כוכבים`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Icon key={n} name="starSolid" size={16} color={n <= f.rating ? colors.yellow : colors.border} />
                        ))}
                      </View>
                      <Text style={styles.axis}>{fullDate(f.createdAt)}</Text>
                    </View>
                    <Text style={[rtl, f.text ? styles.feedbackText : styles.note]}>{f.text || 'בלי מילים, רק כוכבים'}</Text>
                  </View>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>
    </Background>
  );
}

function Tile({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <View style={[cardStyle, styles.tile]}>
      <Text style={[rtl, styles.tileLabel]}>{label}</Text>
      <Text style={[rtl, styles.tileValue]}>{value}</Text>
      {!!sub && <Text style={[rtl, styles.tileSub]}>{sub}</Text>}
    </View>
  );
}

function DayFigure({ label, value }: { label: string; value: number | string }) {
  return (
    <View style={styles.dayFigure}>
      <Text style={[rtl, styles.dayValue]}>{value}</Text>
      <Text style={[rtl, styles.tileSub]}>{label}</Text>
    </View>
  );
}

const CHART_HEIGHT = 120;

/** Daily bars, oldest on the right as Hebrew reads. `inner` draws a second, darker count inside each bar. */
function Chart<T extends { day: string }>({
  title,
  legend = 'החלק הכהה: מי שיצרו משחק',
  days,
  value,
  inner,
  picked,
  onPick,
}: {
  title: string;
  /** Says what the darker part of each bar counts. */
  legend?: string;
  days: T[];
  value: (d: T) => number;
  inner?: (d: T) => number;
  picked?: string;
  onPick: (day: string) => void;
}) {
  const max = Math.max(1, ...days.map(value));
  const gap = days.length > 40 ? 1 : 3;
  return (
    <View style={[cardStyle, styles.card]}>
      <View style={styles.chartHead}>
        <Text style={[rtl, styles.cardTitle, { flex: 1 }]}>{title}</Text>
        <Text style={styles.note}>שיא {max}</Text>
      </View>
      {inner && <Text style={[rtl, styles.note]}>{legend}</Text>}
      <View style={[styles.bars, { gap }]}>
        {days.map((d) => {
          const on = d.day === picked;
          return (
            <Pressable
              key={d.day}
              accessibilityRole="button"
              accessibilityLabel={`${shortDate(d.day)}: ${value(d)}`}
              onPress={() => onPick(d.day)}
              style={styles.barSlot}>
              <View style={[styles.bar, { height: `${(value(d) / max) * 100}%` }, inner ? styles.barOuter : null, on && (inner ? styles.barOuterOn : styles.barOn)]}>
                {inner && <View style={[styles.barInner, { height: `${value(d) ? (inner(d) / value(d)) * 100 : 0}%` }, on && styles.barOn]} />}
              </View>
            </Pressable>
          );
        })}
      </View>
      {days.length > 0 && (
        <View style={styles.chartHead}>
          <Text style={styles.axis}>{shortDate(days[0].day)}</Text>
          <Text style={styles.axis}>{shortDate(days[days.length - 1].day)}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingTop: 4, paddingBottom: 40, gap: 14, width: '100%', maxWidth: 600, alignSelf: 'center' },
  segments: { flexDirection: 'row-reverse', backgroundColor: colors.raised, borderRadius: 14, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  segmentOn: { backgroundColor: colors.card },
  segmentText: { fontFamily: font.medium, fontSize: 14, color: colors.muted, textAlign: 'center' },
  segmentTextOn: { fontFamily: font.bold, color: colors.text },
  note: { fontFamily: font.regular, fontSize: 13, color: colors.muted },
  card: { padding: 16, gap: 10 },
  cardTitle: { fontFamily: font.bold, fontSize: 17, color: colors.text },
  tiles: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12 },
  tile: { flexGrow: 1, flexBasis: '45%', padding: 14, gap: 2 },
  tileLabel: { fontFamily: font.medium, fontSize: 14, color: colors.muted },
  tileValue: { fontFamily: font.extraBold, fontSize: 30, color: colors.text },
  tileSub: { fontFamily: font.regular, fontSize: 13, color: colors.muted },
  dayGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', rowGap: 10 },
  dayFigure: { flexBasis: '25%', paddingLeft: 6 },
  dayValue: { fontFamily: font.bold, fontSize: 18, color: colors.text },
  chartHead: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  bars: { flexDirection: 'row-reverse', alignItems: 'flex-end', height: CHART_HEIGHT },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { backgroundColor: colors.blue, borderTopLeftRadius: 3, borderTopRightRadius: 3, minHeight: 2, justifyContent: 'flex-end', overflow: 'hidden' },
  barOn: { backgroundColor: colors.blueDark },
  barOuter: { backgroundColor: '#CFC6FF' },
  barOuterOn: { backgroundColor: '#A99BFF' },
  barInner: { backgroundColor: colors.blue },
  section: { fontFamily: font.extraBold, fontSize: 20, color: colors.text, marginTop: 10 },
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  rowText: { flex: 1, fontFamily: font.regular, fontSize: 15, color: colors.text },
  rowCount: { fontFamily: font.bold, fontSize: 15, color: colors.text },
  feedback: { gap: 8 },
  stars: { flexDirection: 'row-reverse', gap: 2 },
  feedbackText: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: colors.text },
  axis: { fontFamily: font.regular, fontSize: 12, color: colors.muted },
});
