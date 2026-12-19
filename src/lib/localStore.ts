import { buildDemoGame, buildDemoPreview } from './builtinGames';
import { Attempt } from './report';
import { ChatMessage, DataStore, FEEDBACK_MIN_CHARS, feedbackCharsMissing, GameOptions, GenerateResult, QuotaError, Quota, Test, TEST_LIMIT } from './types';

/** Minimal key-value storage (AsyncStorage-compatible). */
export interface KV {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const TESTS_KEY = 'ttg.tests';
const SHARED_KEY = 'ttg.shared';
const CREATED_KEY = 'ttg.created';
const ATTEMPTS_KEY = 'ttg.attempts';
const FEEDBACK_KEY = 'ttg.feedback';
/** Games added on top of the free ones, like the 2 for the first feedback. */
const BONUS_KEY = 'ttg.bonus';
/** Library games this parent reported, and parents whose games they hid. */
const REPORTED_KEY = 'ttg.reported';
const BLOCKED_KEY = 'ttg.blocked';
/** Games the first feedback adds. */
export const FEEDBACK_REWARD = 2;
const LOCAL_USER = 'local';

function withoutHtml(t: Test): Test {
  const { html: _html, ...rest } = t;
  return rest;
}

/**
 * Demo store that keeps everything on the device. Used when Supabase is not configured.
 * "Generating" a game returns a sample game instead of calling the AI.
 */
export function createLocalStore(kv: KV): DataStore {
  async function read<T>(key: string, fallback: T): Promise<T> {
    const raw = await kv.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  }
  const readTests = () => read<Test[]>(TESTS_KEY, []);
  const readShared = () => read<string[]>(SHARED_KEY, []);

  async function quota(): Promise<Quota> {
    return { used: await read<number>(CREATED_KEY, 0), limit: TEST_LIMIT + (await read<number>(BONUS_KEY, 0)) };
  }

  return {
    quota,

    async listMine() {
      return (await readTests()).map(withoutHtml);
    },

    async listSharedWithMe() {
      const ids = await readShared();
      return (await readTests()).filter((t) => ids.includes(t.id)).map(withoutHtml);
    },

    async listLibrary() {
      const [reported, blocked] = await Promise.all([read<string[]>(REPORTED_KEY, []), read<string[]>(BLOCKED_KEY, [])]);
      return (await readTests())
        .filter((t) => t.isPublic && !reported.includes(t.id) && !blocked.includes(t.ownerId))
        .map(withoutHtml);
    },

    async getTest(id) {
      return (await readTests()).find((t) => t.id === id) ?? null;
    },

    async generate(messages: ChatMessage[], confirm = false, options?: GameOptions): Promise<GenerateResult> {
      const { used, limit } = await quota();
      if (used >= limit) throw new QuotaError();
      const topic = messages.find((m) => m.role === 'user' && m.text.trim())?.text.trim() || 'משחקון';
      if (!confirm) {
        return { reply: 'מעולה! הנה השאלות שהכנתי. רוצים להוסיף או לשנות משהו?', preview: buildDemoPreview(topic) };
      }
      const game = buildDemoGame(topic, options);
      const test: Test = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        ownerId: LOCAL_USER,
        title: game.title,
        subject: game.subject,
        style: options?.style ?? null,
        theme: options?.theme ?? null,
        html: game.html,
        // Private until the parent publishes it, as on the server.
        isPublic: false,
        shareCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
        createdAt: new Date().toISOString(),
      };
      await kv.setItem(TESTS_KEY, JSON.stringify([test, ...(await readTests())]));
      await kv.setItem(CREATED_KEY, JSON.stringify(used + 1));
      return { test: withoutHtml(test) };
    },

    async setPublic(id, isPublic) {
      const tests = (await readTests()).map((t) => (t.id === id ? { ...t, isPublic } : t));
      await kv.setItem(TESTS_KEY, JSON.stringify(tests));
    },

    async reportTest(testId) {
      const reported = await read<string[]>(REPORTED_KEY, []);
      if (!reported.includes(testId)) await kv.setItem(REPORTED_KEY, JSON.stringify([...reported, testId]));
    },

    async blockOwner(ownerId) {
      const blocked = await read<string[]>(BLOCKED_KEY, []);
      if (!blocked.includes(ownerId)) await kv.setItem(BLOCKED_KEY, JSON.stringify([...blocked, ownerId]));
    },

    async redeemShare(code) {
      const test = (await readTests()).find((t) => t.shareCode === code.trim().toUpperCase());
      if (!test) throw new Error('לא נמצא משחק עם הקוד הזה');
      const ids = await readShared();
      if (!ids.includes(test.id)) await kv.setItem(SHARED_KEY, JSON.stringify([...ids, test.id]));
      return withoutHtml(test);
    },

    async getTestByCode(code) {
      return (await readTests()).find((t) => t.shareCode === code.trim().toUpperCase()) ?? null;
    },

    async submitAttempt(code, playerName, score, answers) {
      const test = await this.getTestByCode(code);
      if (!test) throw new Error('לא נמצא משחק עם הקוד הזה');
      const attempt: Attempt = {
        id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        playerName: playerName.trim() || 'ילד/ה',
        ...score,
        answers,
        createdAt: new Date().toISOString(),
      };
      const all = await read<Record<string, Attempt[]>>(ATTEMPTS_KEY, {});
      await kv.setItem(ATTEMPTS_KEY, JSON.stringify({ ...all, [test.id]: [attempt, ...(all[test.id] ?? [])].slice(0, 200) }));
    },

    async listAttempts(testId) {
      return (await read<Record<string, Attempt[]>>(ATTEMPTS_KEY, {}))[testId] ?? [];
    },

    async listMyScores() {
      const all = await read<Record<string, Attempt[]>>(ATTEMPTS_KEY, {});
      return Object.entries(all).flatMap(([testId, list]) => list.map((a) => ({ testId, score: a.score, total: a.total })));
    },

    async startPurchase() {
      throw new Error('במצב דמו אין תשלום');
    },

    async finishPurchase() {
      return 0;
    },

    async sendFeedback(rating, text) {
      if (feedbackCharsMissing(text)) throw new Error(`כתבו לפחות ${FEEDBACK_MIN_CHARS} תווים`);
      const all = await read<{ rating: number; text: string; createdAt: string }[]>(FEEDBACK_KEY, []);
      await kv.setItem(FEEDBACK_KEY, JSON.stringify([...all, { rating, text: text.trim().slice(0, 2000), createdAt: new Date().toISOString() }]));
      if (all.length > 0) return 0;
      await kv.setItem(BONUS_KEY, JSON.stringify((await read<number>(BONUS_KEY, 0)) + FEEDBACK_REWARD));
      return FEEDBACK_REWARD;
    },

    async logLibraryPlay() {},

    async deleteTest(id) {
      await kv.setItem(TESTS_KEY, JSON.stringify((await readTests()).filter((t) => t.id !== id)));
      await kv.setItem(SHARED_KEY, JSON.stringify((await readShared()).filter((x) => x !== id)));
    },
  };
}
