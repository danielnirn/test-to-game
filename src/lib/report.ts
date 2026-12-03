/** One question in a finished game, as the game reported it. */
export interface Answer {
  q: string;
  /** The skill the question tests, e.g. "כפל ב-7". */
  topic: string;
  /** Right on the first try. */
  correct: boolean;
  tries: number;
  /** The first answer chosen, and the right one. Missing in games from before they were reported. */
  given?: string;
  right?: string;
}

/** One finished game. */
export interface Attempt {
  id: string;
  playerName: string;
  score: number;
  total: number;
  answers: Answer[];
  createdAt: string;
}

export interface TopicStat {
  topic: string;
  correct: number;
  total: number;
}

export interface HardQuestion {
  q: string;
  wrong: number;
  asked: number;
  /** The most recent wrong first answer, and the right one, when the game reported them. */
  given?: string;
  right?: string;
}

export interface Report {
  /** Every topic, weakest first. */
  topics: TopicStat[];
  /** Questions missed on the first try, most-missed first. */
  hard: HardQuestion[];
}

/** A topic needs practice when fewer than this share of its questions were right on the first try. */
export const WEAK_BELOW = 0.7;

export function isWeak(t: TopicStat): boolean {
  return t.total > 0 && t.correct / t.total < WEAK_BELOW;
}

/** The answers a game reported, keeping only entries that make sense. */
export function parseAnswers(raw: unknown): Answer[] {
  if (!Array.isArray(raw)) return [];
  const out: Answer[] = [];
  for (const a of raw.slice(0, 100)) {
    if (!a || typeof a.q !== 'string' || !a.q.trim()) continue;
    const tries = Number.isFinite(a.tries) ? Math.max(1, Math.min(Math.round(a.tries), 99)) : 1;
    out.push({
      q: a.q.trim().slice(0, 200),
      topic: typeof a.topic === 'string' ? a.topic.trim().slice(0, 60) : '',
      correct: a.correct === true,
      tries,
      ...(typeof a.given === 'string' && a.given.trim() ? { given: a.given.trim().slice(0, 120) } : {}),
      ...(typeof a.right === 'string' && a.right.trim() ? { right: a.right.trim().slice(0, 120) } : {}),
    });
  }
  return out;
}

/** Where the child struggled, across all the given attempts. */
export function summarize(attempts: Attempt[], otherTopic = 'כללי'): Report {
  const topics = new Map<string, TopicStat>();
  const questions = new Map<string, HardQuestion>();
  for (const attempt of attempts) {
    for (const a of attempt.answers) {
      const name = a.topic || otherTopic;
      const t = topics.get(name) ?? { topic: name, correct: 0, total: 0 };
      t.total++;
      if (a.correct) t.correct++;
      topics.set(name, t);

      const q = questions.get(a.q) ?? { q: a.q, wrong: 0, asked: 0 };
      q.asked++;
      if (!a.correct) {
        q.wrong++;
        if (a.given && a.right && a.given !== a.right) {
          q.given = a.given;
          q.right = a.right;
        }
      }
      questions.set(a.q, q);
    }
  }
  return {
    topics: [...topics.values()].sort((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total),
    hard: [...questions.values()].filter((q) => q.wrong > 0).sort((a, b) => b.wrong - a.wrong).slice(0, 5),
  };
}
