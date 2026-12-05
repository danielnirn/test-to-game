/** Wording the assistant looks for when the parent asks for a vowelized game. */
export const VOWELS_TEXT = 'משחק מנוקד';

/**
 * The parent's first message, with what they picked under the input (the child's grade, a vowelized
 * game) added for the assistant.
 */
export function firstRequest(text: string, grade: string | null, vowels: boolean): string {
  const parts = [text.trim()];
  if (grade) parts.push(`כיתה ${grade}׳`);
  if (vowels) parts.push(VOWELS_TEXT);
  return parts.filter(Boolean).join(' · ');
}
