import { SupabaseClient } from '@supabase/supabase-js';

import { logView } from '../src/lib/visits';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));
jest.mock('../src/lib/supabase', () => ({ supabase: null }));

describe('logView', () => {
  it('counts the screen through log_view', () => {
    const rpc = jest.fn().mockResolvedValue({ error: null });
    logView('library', { rpc } as unknown as SupabaseClient);
    expect(rpc).toHaveBeenCalledWith('log_view', { p_page: 'library' });
  });

  it('never fails the screen when the count fails', async () => {
    const rpc = jest.fn().mockRejectedValue(new Error('offline'));
    expect(() => logView('kid', { rpc } as unknown as SupabaseClient)).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));
  });

  it('does nothing in demo mode', () => {
    expect(() => logView('new', null)).not.toThrow();
  });
});
