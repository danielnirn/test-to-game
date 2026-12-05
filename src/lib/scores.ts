import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Score {
  score: number;
  total: number;
}

export type Scores = Record<string, Score>;

const KEY = 'ttg.scores';

/** True when `next` should replace `prev` as the best result for a game. */
export function isBetter(next: Score, prev: Score | undefined): boolean {
  if (!prev || prev.total <= 0) return true;
  return next.score / next.total > prev.score / prev.total;
}

/** A score a game reported, or null when the numbers do not make sense. */
export function parseScore(score: unknown, total: unknown): Score | null {
  if (typeof score !== 'number' || typeof total !== 'number') return null;
  if (!Number.isFinite(score) || !Number.isFinite(total) || total <= 0 || total > 1000) return null;
  return { score: Math.max(0, Math.min(Math.round(score), Math.round(total))), total: Math.round(total) };
}

/** Best score per game, kept on this device. */
export async function getScores(): Promise<Scores> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Scores) : {};
}

export async function saveScore(testId: string, next: Score): Promise<void> {
  const scores = await getScores();
  if (!isBetter(next, scores[testId])) return;
  await AsyncStorage.setItem(KEY, JSON.stringify({ ...scores, [testId]: next }));
}

/** Adds the best result of each game from finished games reported from links, so a game a child played on another device does not look unplayed. */
export function withReported(scores: Scores, reported: (Score & { testId: string })[]): Scores {
  const best = { ...scores };
  for (const r of reported) {
    const next = parseScore(r.score, r.total);
    if (next && isBetter(next, best[r.testId])) best[r.testId] = next;
  }
  return best;
}
