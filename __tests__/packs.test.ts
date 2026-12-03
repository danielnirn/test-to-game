import { createLocalStore, KV } from '../src/lib/localStore';
import { PACKS } from '../src/lib/packs';

// Jest runs from the project folder; the function is plain text here, not compiled with the app.
const { readFileSync } = require('fs') as { readFileSync(path: string, encoding: 'utf8'): string };
const fn = readFileSync('supabase/functions/paypal/index.ts', 'utf8');

describe('game packs', () => {
  it('charges in the paypal function exactly what the shop shows', () => {
    const charged = [...fn.matchAll(/"(pack-\d+)": \{ tests: (\d+), price: (\d+) \}/g)].map((m) => ({ id: m[1], tests: +m[2], price: +m[3] }));
    expect(charged).toEqual(PACKS.map(({ id, tests, price }) => ({ id, tests, price })));
  });

  it('never costs less than the AI behind it (about 0.75 ₪ a game)', () => {
    for (const p of PACKS) expect(p.price / p.tests).toBeGreaterThan(0.9);
  });

  it('takes no payment in demo mode', async () => {
    const kv: KV = { getItem: async () => null, setItem: async () => {} };
    await expect(createLocalStore(kv).startPurchase('pack-5', 'http://localhost:8081/shop')).rejects.toThrow('דמו');
  });
});
