import { Answer, Attempt } from './report';
import { Score } from './scores';

export type Subject = 'language' | 'math' | 'english' | 'reading' | 'other';

export const SUBJECT_LABELS: Record<Subject, string> = {
  language: 'שפה',
  math: 'חשבון',
  english: 'אנגלית',
  reading: 'הבנת הנקרא',
  other: 'אחר',
};

/** Free games a new parent gets. A parent's own limit can be higher (earlier sign-ups, purchases). */
export const TEST_LIMIT = 5;

export interface Test {
  id: string;
  ownerId: string;
  title: string;
  subject: Subject;
  grade?: string | null;
  /** The game type and world (GAME_STYLES / GAME_THEMES ids); unknown for older games. */
  style?: string | null;
  theme?: string | null;
  /** Full game HTML. Omitted in list results. */
  html?: string;
  isPublic: boolean;
  shareCode: string;
  createdAt: string;
}

export interface ChatImage {
  base64: string;
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  images?: ChatImage[];
}

/** The quiz the assistant proposes, shown to the parent for approval before the game is built. */
export interface GamePreview {
  title: string;
  questions: { q: string; options: string[] }[];
}

/** What the parent sends when they press the confirm button under a preview. */
export const CONFIRM_TEXT = 'מאשרים! צרו את המשחק.';

/** How the parent wants the game to look; picked under the preview. */
export interface GameOptions {
  style: string;
  theme: string;
}

export const GAME_STYLES = [
  { id: 'adventure', label: '🧭 משחק הרפתקה' },
  { id: 'quiz', label: '📝 שאלון אמריקאי' },
];

export const GAME_THEMES = [
  { id: 'surprise', label: '🎨 הפתעה' },
  { id: 'space', label: '🚀 חלל' },
  { id: 'football', label: '⚽ כדורגל' },
  { id: 'kingdom', label: '👑 ממלכה' },
  { id: 'unicorns', label: '🦄 חדי קרן' },
  { id: 'dinosaurs', label: '🦖 דינוזאורים' },
  { id: 'animals', label: '🐶 חיות' },
  { id: 'sea', label: '🐠 מתחת לים' },
];

/** "🐠 מתחת לים · מסע במפה": how a game looks, for its card. Empty when it is unknown. */
export function gameLook(test: Pick<Test, 'style' | 'theme'>): string {
  const theme = GAME_THEMES.find((t) => t.id === test.theme);
  const style = test.style === 'quiz' ? 'שאלון אמריקאי' : test.style === 'adventure' ? 'מסע במפה' : '';
  return [theme && theme.id !== 'surprise' ? theme.label : '', style].filter(Boolean).join(' · ');
}

/** "חשבון · כיתה ב׳": a game's subject and grade. */
export function gameMeta(test: Pick<Test, 'subject' | 'grade'>): string {
  const subject = SUBJECT_LABELS[test.subject] ?? SUBJECT_LABELS.other;
  const grade = test.grade?.trim();
  if (!grade) return subject;
  // "א-ב" is a range of grades; anything that is not plain letters is shown as it is.
  const letters = /^([א-ת])(?:\s*[-–]\s*([א-ת]))?$/.exec(grade);
  if (!letters) return `${subject} · כיתה ${grade}`;
  return letters[2] ? `${subject} · כיתות ${letters[1]}׳–${letters[2]}׳` : `${subject} · כיתה ${letters[1]}׳`;
}

export interface GenerateResult {
  /** A message from the assistant: a follow-up question, or a line introducing the preview. */
  reply?: string;
  /** The proposed questions, waiting for the parent's approval. */
  preview?: GamePreview;
  /** The created game, when one was generated. */
  test?: Test;
}

export interface Quota {
  used: number;
  limit: number;
}

export class QuotaError extends Error {
  constructor(message = 'הגעתם למכסת המשחקים שלכם') {
    super(message);
    this.name = 'QuotaError';
  }
}

/** A guest used up the chat turns of a trial; signing up (free) lets them go on. */
export class GuestLimitError extends QuotaError {
  constructor() {
    super('כדי להמשיך, הירשמו בחינם. המשחקים שיצרתם יישמרו.');
    this.name = 'GuestLimitError';
  }
}

/** The request never got an answer (no network, or the phone went to sleep); the server may still have finished it. */
export class ConnectionError extends Error {
  constructor() {
    super('החיבור נקטע. בדקו את האינטרנט ונסו שוב.');
    this.name = 'ConnectionError';
  }
}

export interface DataStore {
  listMine(): Promise<Test[]>;
  listSharedWithMe(): Promise<Test[]>;
  listLibrary(): Promise<Test[]>;
  getTest(id: string): Promise<Test | null>;
  /**
   * Continues the chat. Until the parent confirms, this returns a question or a preview;
   * with `confirm` it builds the game (and uses one unit of quota).
   */
  generate(messages: ChatMessage[], confirm?: boolean, options?: GameOptions): Promise<GenerateResult>;
  setPublic(id: string, isPublic: boolean): Promise<void>;
  /** Reports another parent's library game; it disappears from my library at once. */
  reportTest(testId: string, reason: string): Promise<void>;
  /** Hides every library game of this parent from me. */
  blockOwner(ownerId: string): Promise<void>;
  redeemShare(code: string): Promise<Test>;
  deleteTest(id: string): Promise<void>;
  quota(): Promise<Quota>;
  /** The game behind a share code. Works without signing in (the child's play link). */
  getTestByCode(code: string): Promise<Test | null>;
  /** Saves one finished game for the parent's report. Works without signing in. */
  submitAttempt(code: string, playerName: string, score: Score, answers: Answer[]): Promise<void>;
  /** Finished games of a test I created, newest first. */
  listAttempts(testId: string): Promise<Attempt[]>;
  /** The score of every finished game of the tests I created. */
  listMyScores(): Promise<(Score & { testId: string })[]>;
  /** A parent's feedback on the app: 1-5 stars and optional words. Returns the games it added: 2 for the first one. */
  sendFeedback(rating: number, text: string): Promise<number>;
  /** Opens a PayPal order for a pack and returns PayPal's payment page; the parent comes back to `returnUrl`. */
  startPurchase(packId: string, returnUrl: string): Promise<string>;
  /** After PayPal sends the parent back: takes the payment and returns the games added (0 if added before). */
  finishPurchase(orderId: string): Promise<number>;
  /** Notes that I opened a library game, from the library tab or the chat's suggestion; my own games are not counted. Never fails. */
  logLibraryPlay(gameId: string, source: 'library' | 'suggested'): Promise<void>;
}

/** The fewest characters a feedback's words may have, not counting spaces at the ends. The server checks it too. */
export const FEEDBACK_MIN_CHARS = 5;

/** How many more characters the words need before the feedback can be sent; 0 when they are long enough. */
export function feedbackCharsMissing(text: string): number {
  return Math.max(0, FEEDBACK_MIN_CHARS - text.trim().length);
}
