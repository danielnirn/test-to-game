import { Test } from './types';

/** Words that say nothing about the topic. */
const STOP = new Set(['של', 'עד', 'את', 'על', 'עם', 'או', 'גם', 'כיתה', 'מבחן', 'משחק', 'משחקון', 'תרגול', 'לתרגל', 'נושא', 'שאלות', 'דוגמה', 'בבקשה', 'רוצה', 'רוצים', 'לילד', 'לילדה']);

/** Hebrew letters that attach to the front of a word: and, the, in, to, from, that, as. */
const PREFIX = /^[והבלמשכ]+/;

/** The meaningful words of a text: no niqqud or punctuation, no stop words, single letters dropped. */
export function topicWords(text: string): string[] {
  return text
    .replace(/[֑-ׇ]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

/** Two words match when equal, or equal once a Hebrew prefix is dropped ("וחיסור" and "חיסור"). */
function same(a: string, b: string): boolean {
  if (a === b) return true;
  const strip = (w: string) => (w.length > 3 ? w.replace(PREFIX, '') : w);
  const sa = strip(a);
  const sb = strip(b);
  return sa.length > 1 && (sa === sb || sa === b || a === sb);
}

/**
 * Library games whose title the parent's request covers: most of the title's meaningful words
 * appear in the request. Words, not meaning, so it costs nothing and needs no server.
 */
export function findSimilar(request: string, games: Test[], max = 3): Test[] {
  const asked = topicWords(request);
  if (asked.length === 0) return [];
  const scored = games
    .map((game) => {
      const words = topicWords(game.title);
      const hits = words.filter((w) => asked.some((a) => same(a, w))).length;
      return { game, hits, share: words.length ? hits / words.length : 0, need: Math.min(2, words.length) };
    })
    // Most of the title, and two words of it unless the title has only one.
    .filter((s) => s.hits > 0 && s.hits >= s.need && s.share >= 0.6);
  scored.sort((a, b) => b.share - a.share || b.hits - a.hits);
  const seen = new Set<string>();
  return scored
    .map((s) => s.game)
    .filter((g) => !seen.has(g.title) && seen.add(g.title))
    .slice(0, max);
}
