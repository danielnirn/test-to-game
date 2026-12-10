import { gameLook, SUBJECT_LABELS, Test } from './types';

/** Lower case, no niqqud, and no quote marks, so "כיתה ג׳" finds "כיתה ג" and the other way round. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[֑-ׇ]/g, '')
    .replace(/["'׳״`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The games whose title, subject, grade or look contain every word of the query. An empty query keeps them all.
 * A one-letter word, like a grade, must match a whole word: "א" finds "כיתה א" but not "אנגלית".
 */
export function searchTests(tests: Test[], query: string): Test[] {
  const words = normalize(query).split(' ').filter(Boolean);
  if (words.length === 0) return tests;
  return tests.filter((t) => {
    const text = normalize([t.title, SUBJECT_LABELS[t.subject] ?? '', t.grade ? `כיתה ${t.grade}` : '', gameLook(t)].join(' '));
    const parts = text.split(/[\s-]+/);
    return words.every((w) => (w.length === 1 ? parts.includes(w) : parts.some((p) => p.includes(w))));
  });
}
