import { GameContent } from './gameTemplate';

/** What a parent can learn about a game before playing it. */
export interface GameInfo {
  questions: number;
  /** Topics the questions practise, in order, without repeats. */
  topics: string[];
  sample?: { q: string; options: string[]; answer: number };
}

/**
 * Reads a game's content back from its HTML (the `var D=...;` the template writes). Null for games
 * made before the templates, whose HTML holds no content to read.
 */
export function gameInfo(html: string | undefined): GameInfo | null {
  const start = html?.indexOf('var D=');
  if (!html || start === undefined || start < 0) return null;
  const from = start + 'var D='.length;
  // The content is JSON followed by ';'. A ';' can also appear inside its strings, so try each one.
  for (let end = html.indexOf(';', from); end >= 0; end = html.indexOf(';', end + 1)) {
    let content: GameContent;
    try {
      content = JSON.parse(html.slice(from, end)) as GameContent;
    } catch {
      continue;
    }
    if (!Array.isArray(content.questions)) return null;
    const topics = [...new Set(content.questions.map((q) => q.topic?.trim()).filter((t): t is string => !!t))];
    const first = content.questions[0];
    return {
      questions: content.questions.length,
      topics,
      sample: first ? { q: first.q, options: first.options, answer: first.answer } : undefined,
    };
  }
  return null;
}
