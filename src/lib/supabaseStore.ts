import { FunctionsHttpError, SupabaseClient } from '@supabase/supabase-js';

import { storedGameHtml } from './gameTemplate';
import { Attempt, parseAnswers } from './report';
import { ChatMessage, ConnectionError, DataStore, GameOptions, GenerateResult, PurchaseRefusedError, QuotaError, Subject, Test, TEST_LIMIT } from './types';

const LIST_COLUMNS = 'id, owner_id, title, subject, grade, style, theme, is_public, share_code, created_at';

interface TestRow {
  id: string;
  owner_id: string;
  title: string;
  subject: string;
  grade: string | null;
  style?: string | null;
  theme?: string | null;
  html?: string;
  is_public: boolean;
  share_code: string;
  created_at: string;
}

function toTest(row: TestRow): Test {
  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    subject: row.subject as Subject,
    grade: row.grade,
    style: row.style ?? null,
    theme: row.theme ?? null,
    html: storedGameHtml(row.html),
    isPublic: row.is_public,
    shareCode: row.share_code,
    createdAt: row.created_at,
  };
}

export function createSupabaseStore(client: SupabaseClient): DataStore {
  async function userId(): Promise<string> {
    const { data } = await client.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new Error('יש להתחבר מחדש');
    return id;
  }

  async function invokePaypal(body: object, failure: string) {
    const { data, error } = await client.functions.invoke('paypal', { body });
    if (error) {
      if (error instanceof FunctionsHttpError) throw new Error((await error.context.json().catch(() => null))?.error ?? failure);
      throw new ConnectionError();
    }
    return data;
  }

  return {
    async listMine() {
      const { data, error } = await client
        .from('tests')
        .select(LIST_COLUMNS)
        .eq('owner_id', await userId())
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as TestRow[]).map(toTest);
    },

    async listSharedWithMe() {
      const { data, error } = await client
        .from('test_shares')
        .select(`tests(${LIST_COLUMNS})`)
        .eq('user_id', await userId());
      if (error) throw error;
      return (data as unknown as { tests: TestRow | null }[])
        .filter((r) => r.tests)
        .map((r) => toTest(r.tests!));
    },

    async listLibrary() {
      // Games I reported and parents I blocked stay out of my library. Row security returns only my own rows.
      const [games, reported, blocked] = await Promise.all([
        client.from('tests').select(LIST_COLUMNS).eq('is_public', true).order('created_at', { ascending: false }).limit(200),
        client.from('test_reports').select('test_id'),
        client.from('blocked_parents').select('blocked_id'),
      ]);
      if (games.error) throw games.error;
      const hiddenGames = new Set((reported.data ?? []).map((r: { test_id: string }) => r.test_id));
      const hiddenOwners = new Set((blocked.data ?? []).map((b: { blocked_id: string }) => b.blocked_id));
      return (games.data as TestRow[]).filter((t) => !hiddenGames.has(t.id) && !hiddenOwners.has(t.owner_id)).map(toTest);
    },

    async getTest(id) {
      const { data, error } = await client.from('tests').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data ? toTest(data as TestRow) : null;
    },

    async generate(messages: ChatMessage[], confirm = false, options?: GameOptions): Promise<GenerateResult> {
      const { data, error } = await client.functions.invoke('generate-game', { body: { messages, confirm, options } });
      if (error) {
        if (error instanceof FunctionsHttpError) {
          const body = await error.context.json().catch(() => null);
          if (error.context.status === 403 && body?.code === 'quota') throw new QuotaError();
          throw new Error(body?.error ?? 'יצירת המשחקון נכשלה, נסו שוב');
        }
        throw new ConnectionError();
      }
      return { reply: data.reply, preview: data.preview, test: data.test ? toTest(data.test as TestRow) : undefined };
    },

    async setPublic(id, isPublic) {
      const { error } = await client.from('tests').update({ is_public: isPublic }).eq('id', id);
      // P0001: the database refused to publish a game that reports took out of the library, and says why.
      if (error) throw new Error(error.code === 'P0001' ? error.message : 'העדכון נכשל');
    },

    async reportTest(testId, reason) {
      const { error } = await client.from('test_reports').insert({ test_id: testId, reason: reason.slice(0, 500) });
      // 23505: reported before, which is fine.
      if (error && error.code !== '23505') throw new Error('שליחת הדיווח נכשלה, נסו שוב');
    },

    async blockOwner(ownerId) {
      const { error } = await client.from('blocked_parents').insert({ blocked_id: ownerId });
      if (error && error.code !== '23505') throw new Error('ההסתרה נכשלה, נסו שוב');
    },

    async redeemShare(code) {
      const { data, error } = await client.rpc('redeem_share', { p_code: code.trim().toUpperCase() });
      if (error || !data) throw new Error('לא נמצא משחק עם הקוד הזה');
      const test = await this.getTest(data as string);
      if (!test) throw new Error('לא נמצא משחק עם הקוד הזה');
      return test;
    },

    async deleteTest(id) {
      const uid = await userId();
      // Removes my own test, or just my access to a test someone shared with me.
      await client.from('test_shares').delete().eq('test_id', id).eq('user_id', uid);
      const { error } = await client.from('tests').delete().eq('id', id).eq('owner_id', uid);
      if (error) throw error;
    },

    async getTestByCode(code) {
      const { data, error } = await client.rpc('game_by_code', { p_code: code });
      if (error) throw error;
      const row = (data as TestRow[] | null)?.[0];
      return row ? toTest(row) : null;
    },

    async submitAttempt(code, playerName, score, answers) {
      const { data, error } = await client.rpc('submit_attempt', {
        p_code: code,
        p_name: playerName,
        p_score: score.score,
        p_total: score.total,
        p_answers: answers,
      });
      if (error || !data) throw new Error('שמירת התוצאה נכשלה');
    },

    async listMyScores() {
      // Only the attempts of my own tests are visible to me.
      const { data, error } = await client.from('attempts').select('test_id, score, total');
      if (error) throw error;
      return (data ?? []).map((r) => ({ testId: r.test_id, score: r.score, total: r.total }));
    },

    async listAttempts(testId) {
      const { data, error } = await client
        .from('attempts')
        .select('id, player_name, score, total, answers, created_at')
        .eq('test_id', testId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map(
        (r): Attempt => ({
          id: r.id,
          playerName: r.player_name,
          score: r.score,
          total: r.total,
          answers: parseAnswers(r.answers),
          createdAt: r.created_at,
        }),
      );
    },

    async sendFeedback(rating, text) {
      const { data, error } = await client.rpc('send_feedback', { p_rating: rating, p_text: text.trim().slice(0, 2000) });
      if (error) throw new Error('שליחת חוות הדעת נכשלה');
      return Number(data) || 0;
    },

    async startPurchase(packId, returnUrl) {
      const data = await invokePaypal({ action: 'create', pack: packId, returnUrl }, 'פתיחת התשלום נכשלה, נסו שוב');
      return data.url as string;
    },

    async creditApplePurchase(transactionId) {
      const { data, error } = await client.functions.invoke('apple-purchase', { body: { transactionId } });
      if (error) {
        if (error instanceof FunctionsHttpError) {
          const body = await error.context.json().catch(() => null);
          if (error.context.status === 422) throw new PurchaseRefusedError(body?.error ?? 'הרכישה לא אומתה');
          throw new Error(body?.error ?? 'אימות הרכישה נכשל, ננסה שוב');
        }
        throw new ConnectionError();
      }
      return Number(data?.tests) || 0;
    },

    async finishPurchase(orderId) {
      const data = await invokePaypal({ action: 'capture', orderId }, 'אישור התשלום נכשל, נסו שוב');
      return Number(data.tests) || 0;
    },

    async quota() {
      const { data, error } = await client
        .from('profiles')
        .select('*')
        .eq('id', await userId())
        .maybeSingle();
      if (error) throw error;
      return { used: data?.tests_created ?? 0, limit: data?.test_limit ?? TEST_LIMIT };
    },
  };
}
