import { SupabaseClient } from '@supabase/supabase-js';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { supabase } from './supabase';

/** The screens counted on the dashboard; `log_view` ignores any other name. */
export type Page = 'new' | 'library' | 'mine' | 'login' | 'shop' | 'play' | 'kid';

/** Counts one visit to a screen. Never fails the screen: a lost count is fine. */
export function logView(page: Page, client: SupabaseClient | null = supabase): void {
  if (!client) return;
  Promise.resolve(client.rpc('log_view', { p_page: page })).catch(() => {});
}

/** Counts a visit each time the screen comes into view. */
export function useLogView(page: Page): void {
  useFocusEffect(useCallback(() => logView(page), [page]));
}
