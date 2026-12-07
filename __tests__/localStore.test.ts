import { createLocalStore, KV } from '../src/lib/localStore';
import { QuotaError, TEST_LIMIT } from '../src/lib/types';

function memoryKV(): KV {
  const map = new Map<string, string>();
  return {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => void map.set(k, v),
  };
}

const ask = [{ role: 'user' as const, text: 'מבחן בחשבון לכיתה ב' }];

describe('local store', () => {
  it('creates a playable game and counts it against the quota', async () => {
    const store = createLocalStore(memoryKV());
    const { test } = await store.generate(ask, true);

    expect(test?.title).toContain('מבחן בחשבון');
    expect(await store.quota()).toEqual({ used: 1, limit: TEST_LIMIT });
    expect(await store.listMine()).toHaveLength(1);
    expect((await store.getTest(test!.id))?.html).toContain('<!DOCTYPE html>');
  });

  it('shows a preview first, without creating a game or using quota', async () => {
    const store = createLocalStore(memoryKV());
    const { preview, test } = await store.generate(ask);

    expect(test).toBeUndefined();
    expect(preview?.questions.length).toBeGreaterThan(0);
    expect(await store.quota()).toEqual({ used: 0, limit: TEST_LIMIT });
    expect(await store.listMine()).toHaveLength(0);
  });

  it('refuses to create more games than the limit, even after deleting some', async () => {
    const store = createLocalStore(memoryKV());
    for (let i = 0; i < TEST_LIMIT; i++) await store.generate(ask, true);
    const [first] = await store.listMine();
    await store.deleteTest(first.id);

    await expect(store.generate(ask, true)).rejects.toBeInstanceOf(QuotaError);
    expect(await store.listMine()).toHaveLength(TEST_LIMIT - 1);
  });

  it('keeps a new game private until the parent publishes it to the shared library', async () => {
    const store = createLocalStore(memoryKV());
    const { test } = await store.generate(ask, true);
    expect(test!.isPublic).toBe(false);
    expect(await store.listLibrary()).toHaveLength(0);

    await store.setPublic(test!.id, true);
    expect((await store.listLibrary()).map((t) => t.id)).toEqual([test!.id]);

    await store.setPublic(test!.id, false);
    expect(await store.listLibrary()).toHaveLength(0);
  });

  it('hides a reported game, and every game of a hidden parent, from the library', async () => {
    const store = createLocalStore(memoryKV());
    const { test: first } = await store.generate(ask, true);
    const { test: second } = await store.generate(ask, true);
    await store.setPublic(first!.id, true);
    await store.setPublic(second!.id, true);
    expect(await store.listLibrary()).toHaveLength(2);

    await store.reportTest(first!.id, 'אחר');
    expect((await store.listLibrary()).map((t) => t.id)).toEqual([second!.id]);

    await store.blockOwner(second!.ownerId);
    expect(await store.listLibrary()).toHaveLength(0);
  });

  it('adds a game by share code and rejects unknown codes', async () => {
    const store = createLocalStore(memoryKV());
    const { test } = await store.generate(ask, true);

    await store.redeemShare(test!.shareCode.toLowerCase());
    expect((await store.listSharedWithMe()).map((t) => t.id)).toEqual([test!.id]);
    await expect(store.redeemShare('NOPE00')).rejects.toThrow();
  });

  it('opens a game by its code and keeps finished games for the report, newest first', async () => {
    const store = createLocalStore(memoryKV());
    const { test } = await store.generate(ask, true);
    const code = test!.shareCode.toLowerCase();

    expect((await store.getTestByCode(code))?.html).toContain('<!DOCTYPE html>');
    expect(await store.getTestByCode('NOPE00')).toBeNull();

    const answers = [{ q: '2 + 2 = ?', topic: 'חיבור', correct: true, tries: 1 }];
    await store.submitAttempt(code, 'נועה', { score: 1, total: 2 }, answers);
    await store.submitAttempt(code, ' ', { score: 2, total: 2 }, []);

    const attempts = await store.listAttempts(test!.id);
    expect(attempts.map((a) => [a.playerName, a.score])).toEqual([['ילד/ה', 2], ['נועה', 1]]);
    expect(attempts[1].answers).toEqual(answers);
    await expect(store.submitAttempt('NOPE00', 'x', { score: 1, total: 1 }, [])).rejects.toThrow();
    expect(await store.listMyScores()).toEqual([
      { testId: test!.id, score: 2, total: 2 },
      { testId: test!.id, score: 1, total: 2 },
    ]);
  });
});
