import AsyncStorage from '@react-native-async-storage/async-storage';

import { BUILTIN_TESTS, getBuiltinTest } from './builtinGames';
import { createLocalStore } from './localStore';
import { supabase } from './supabase';
import { createSupabaseStore } from './supabaseStore';
import { DataStore, Test } from './types';

/** The single data layer of the app: Supabase when configured, on-device demo otherwise. */
export const store: DataStore = supabase ? createSupabaseStore(supabase) : createLocalStore(AsyncStorage);

/** Built-in games first, then games parents published to the shared library. */
export async function listLibraryWithBuiltins(): Promise<Test[]> {
  return [...BUILTIN_TESTS, ...(await store.listLibrary())];
}

export async function loadTest(id: string): Promise<Test | null> {
  return getBuiltinTest(id) ?? (await store.getTest(id));
}
