import AsyncStorage from '@react-native-async-storage/async-storage';
import { FunctionsHttpError } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { requestAppleIdentity } from './appleSignIn';
import { authErrorText } from './authErrors';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

export interface AppUser {
  id: string;
  name: string;
}

interface AuthState {
  user: AppUser | null;
  loading: boolean;
  /** True when Supabase is not configured and the app keeps data on the device only. */
  demoMode: boolean;
  /** Google sign-in, or entering demo mode when Supabase is not configured. */
  signIn(): Promise<void>;
  /** Sign in with Apple, on iPhone and iPad only. Does nothing when the parent closes Apple's sheet. */
  signInWithApple(): Promise<void>;
  /**
   * Email and password: signs in, or creates the account when `isNew`. A new account must confirm its address
   * first, so sign-up resolves to 'check-email'. Throws a message for the parent.
   */
  signInWithEmail(email: string, password: string, isNew: boolean): Promise<'check-email' | void>;
  /** Emails a link that signs the parent in on the new-password screen. */
  resetPassword(email: string): Promise<void>;
  /** Sets a new password for the signed-in parent (after following the reset link). */
  setNewPassword(password: string): Promise<void>;
  signOut(): Promise<void>;
  /**
   * Deletes the parent's account and everything saved with it (games, shares, reports, purchases), then signs out.
   * In demo mode it clears the data kept on this device. Throws a message for the parent.
   */
  deleteAccount(): Promise<void>;
}

const DEMO_KEY = 'ttg.demoUser';
const DEMO_USER: AppUser = { id: 'local', name: 'הורה (מצב דמו)' };

const AuthContext = createContext<AuthState | null>(null);

async function signInWithGoogle(): Promise<void> {
  if (!supabase) return;
  if (Platform.OS === 'web') {
    // Return to the app's own root, which is under a sub-path when hosted on GitHub Pages.
    const redirectTo = window.location.origin + (process.env.EXPO_BASE_URL ?? '');
    await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    return;
  }
  const redirectTo = Linking.createURL('auth-callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data.url) throw error ?? new Error('ההתחברות נכשלה');
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return;
  const params = new URLSearchParams(result.url.split('#')[1] ?? '');
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (!access_token || !refresh_token) throw new Error('ההתחברות נכשלה');
  await supabase.auth.setSession({ access_token, refresh_token });
}

async function signInWithAppleId(): Promise<void> {
  if (!supabase) return;
  const identity = await requestAppleIdentity();
  if (!identity) return;
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: identity.idToken, nonce: identity.nonce });
  if (error) throw new Error(authErrorText(error));
  // Apple shares the name only on the first sign-in, and only with the app, so keep it on the account.
  if (identity.name) await supabase.auth.updateUser({ data: { full_name: identity.name } }).catch(() => {});
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      AsyncStorage.getItem(DEMO_KEY).then((v) => {
        setUser(v ? DEMO_USER : null);
        setLoading(false);
      });
      return;
    }
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user;
      setUser(u ? { id: u.id, name: u.user_metadata?.full_name ?? u.email ?? 'הורה' } : null);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async () => {
    if (supabase) return signInWithGoogle();
    await AsyncStorage.setItem(DEMO_KEY, '1');
    setUser(DEMO_USER);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string, isNew: boolean) => {
    if (!supabase) return;
    const credentials = { email: email.trim(), password };
    // The confirmation link brings the parent back to the site, which signs them in.
    const emailRedirectTo = Platform.OS === 'web' ? window.location.origin : 'https://hatzilu.app';
    const { data, error } = isNew
      ? await supabase.auth.signUp({ ...credentials, options: { emailRedirectTo } })
      : await supabase.auth.signInWithPassword(credentials);
    if (error) throw new Error(authErrorText(error));
    if (isNew && !data.session) {
      // Supabase hides an existing address on sign-up: no identities means the account is already there.
      if (data.user?.identities?.length === 0) throw new Error(authErrorText({ code: 'user_already_exists' }));
      return 'check-email';
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (!supabase) return;
    const redirectTo = `${Platform.OS === 'web' ? window.location.origin : 'https://hatzilu.app'}/new-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (error) throw new Error(authErrorText(error));
  }, []);

  const setNewPassword = useCallback(async (password: string) => {
    if (!supabase) return;
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(authErrorText(error));
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
      return;
    }
    await AsyncStorage.removeItem(DEMO_KEY);
    setUser(null);
  }, []);

  const signInWithApple = useCallback(() => signInWithAppleId(), []);

  const deleteAccount = useCallback(async () => {
    if (supabase) {
      const { error } = await supabase.functions.invoke('delete-account', { body: {} });
      if (error) {
        const body = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
        throw new Error(body?.error ?? 'מחיקת החשבון נכשלה. בדקו את החיבור ונסו שוב.');
      }
    }
    // What this device keeps under the app's own keys goes too: all of it in demo mode, and scores,
    // the player's name and other small things with an account.
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('ttg.'));
    await AsyncStorage.multiRemove(keys);
    if (supabase) {
      // The account is gone on the server, so only the session on this device is left to clear.
      await supabase.auth.signOut({ scope: 'local' });
    } else {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, demoMode: !supabase, signIn, signInWithApple, signInWithEmail, resetPassword, setNewPassword, signOut, deleteAccount }),
    [user, loading, signIn, signInWithApple, signInWithEmail, resetPassword, setNewPassword, signOut, deleteAccount],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
