jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import { getFeedbackPrompt, setFeedbackPrompt, shouldAskFeedback } from '../src/lib/feedback';
import { createLocalStore, KV } from '../src/lib/localStore';
import { feedbackCharsMissing } from '../src/lib/types';

describe('feedback prompt', () => {
  it('asks once a game was played, and never after it was sent or closed', () => {
    expect(shouldAskFeedback('open', true)).toBe(true);
    expect(shouldAskFeedback('open', false)).toBe(false);
    expect(shouldAskFeedback('sent', true)).toBe(false);
    expect(shouldAskFeedback('dismissed', true)).toBe(false);
  });

  it('remembers the answer on this device', async () => {
    expect(await getFeedbackPrompt()).toBe('open');
    await setFeedbackPrompt('dismissed');
    expect(await getFeedbackPrompt()).toBe('dismissed');
  });

  it('keeps feedback in the demo store, trimmed', async () => {
    const map = new Map<string, string>();
    const kv: KV = { getItem: async (k) => map.get(k) ?? null, setItem: async (k, v) => void map.set(k, v) };
    await createLocalStore(kv).sendFeedback(5, '  מעולה לפני מבחן  ');
    expect(JSON.parse(map.get('ttg.feedback')!)).toEqual([expect.objectContaining({ rating: 5, text: 'מעולה לפני מבחן' })]);
  });

  it('adds 2 games for the first feedback only', async () => {
    const map = new Map<string, string>();
    const kv: KV = { getItem: async (k) => map.get(k) ?? null, setItem: async (k, v) => void map.set(k, v) };
    const store = createLocalStore(kv);
    const before = (await store.quota()).limit;
    expect(await store.sendFeedback(4, 'עזר לנו מאוד')).toBe(2);
    expect(await store.sendFeedback(5, 'שוב תודה רבה')).toBe(0);
    expect((await store.quota()).limit).toBe(before + 2);
  });

  it('needs at least 5 characters of words, not counting spaces at the ends', async () => {
    expect(feedbackCharsMissing('')).toBe(5);
    expect(feedbackCharsMissing('   טוב   ')).toBe(2);
    expect(feedbackCharsMissing('מעולה')).toBe(0);
    const kv: KV = { getItem: async () => null, setItem: async () => {} };
    await expect(createLocalStore(kv).sendFeedback(5, 'קצר')).rejects.toThrow('5 תווים');
  });
});
