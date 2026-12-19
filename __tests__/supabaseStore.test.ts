import { FunctionsHttpError, SupabaseClient } from '@supabase/supabase-js';

import { createSupabaseStore } from '../src/lib/supabaseStore';
import { GuestLimitError, QuotaError } from '../src/lib/types';

/** A client whose generate-game function answers with this status and body. */
function clientAnswering(status: number, body: unknown): SupabaseClient {
  const error = new FunctionsHttpError(new Response(JSON.stringify(body), { status }));
  return { functions: { invoke: async () => ({ data: null, error }) } } as unknown as SupabaseClient;
}

const ask = [{ role: 'user' as const, text: 'לוח הכפל' }];

describe('generate errors', () => {
  it('tells a guest who used up the trial chat to sign up', async () => {
    const store = createSupabaseStore(clientAnswering(403, { code: 'guest', error: 'x' }));
    await expect(store.generate(ask)).rejects.toBeInstanceOf(GuestLimitError);
  });

  it('keeps the games quota apart from the guest limit', async () => {
    const store = createSupabaseStore(clientAnswering(403, { code: 'quota', error: 'x' }));
    const error = await store.generate(ask).catch((e) => e);
    expect(error).toBeInstanceOf(QuotaError);
    expect(error).not.toBeInstanceOf(GuestLimitError);
  });
});
