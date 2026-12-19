import AsyncStorage from '@react-native-async-storage/async-storage';
import { FunctionsHttpError } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { authErrorText } from './authErrors';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

export interface AppUser {
  id: string;
  name: string;
  /** A visitor trying the app before signing up (Supabase anonymous sign-in). */
  guest: boolean;
}

interface AuthState {
  user: AppUser | null;
  loading: boolean;
  /** True when Supabase is not configured and the app keeps data on the device only. */
  demoMode: boolean;
  /** Google sign-in, or entering demo mode when Supabase is not configured. A guest keeps their games. */
  signIn(): Promise<void>;
  /** Lets a visitor in as a guest, without an account. */
  startGuest(): Promise<void>;
  /**
   * Email and password: signs in, or creates the account when `isNew`. A new account must confirm its address
   * first, so sign-up resolves to 'check-email'. Throws a message for the parent. A guest signing up keeps their
   * games: only the address is sent, and they choose the password after following the link.
   */
  signInWithEmail(email: string, password: string, isNew: boolean): Promise<'check-email' | void>;
  /** Emails a link that signs the parent in on the new-password screen. */
  resetPassword(email: string): Promise<void>;
  /** Sets a new password for the signed-in parent (after following the reset link). */
  setNewPassword(password: string): Promise<void>;
  signOut(): Promise<void>;
  /**
   * Deletes the parent's account (or the guest's) and everything saved with it, then signs out. In demo mode it
   * clears the data kept on this device. Throws a message for the parent.
   */
  deleteAccount(): Promise<void>;
}

const DEMO_KEY = 'ttg.demoUser';
/** The app's URL scheme, as `scheme` in app.json. */
const APP_SCHEME = 'testtogame';
const DEMO_USER: AppUser = { id: 'local', name: 'הורה (מצב דמו)', guest: false };
/** Set while a guest is away linking Google, so a refusal on return can fall back to a plain sign-in. */
const LINKING_KEY = 'ttg.linking';

const AuthContext = createContext<AuthState | null>(null);

/** `link` adds Google to the signed-in guest, so their games stay theirs. */
async function signInWithGoogle(link = false): Promise<void> {
  if (!supabase) return;
  const auth = supabase.auth;
  const oauth = link ? auth.linkIdentity.bind(auth) : auth.signInWithOAuth.bind(auth);
  if (Platform.OS === 'web') {
    // Return to the app's own root, which is under a sub-path when hosted on GitHub Pages.
    const redirectTo = window.location.origin + (process.env.EXPO_BASE_URL ?? '');
    if (link) sessionStorage.setItem(LINKING_KEY, '1');
    const { error } = await oauth({ provider: 'google', options: { redirectTo } });
    if (error) throw error;
    return;
  }
  // The app's own scheme, not Linking.createURL: in Expo Go that gives exp://<computer's IP>, and Supabase
  // refuses any return address whose host is an IP, sending the parent to the website instead. On iPhone the
  // sign-in window catches this address itself, so it also works in Expo Go.
  const redirectTo = `${APP_SCHEME}://auth-callback`;
  const { data, error } = await oauth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
  if (error || !data.url) throw error ?? new Error('ההתחברות נכשלה');
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return;
  const params = new URLSearchParams(result.url.split('#')[1] ?? '');
  // This Google account already has its own account here: sign in to that one instead.
  if (link && (params.get('error') || new URLSearchParams(result.url.split('?')[1]?.split('#')[0] ?? '').get('error'))) {
    return signInWithGoogle(false);
  }
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (!access_token || !refresh_token) throw new Error('ההתחברות נכשלה');
  await supabase.auth.setSession({ access_token, refresh_token });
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
    // Back from linking Google to a guest, and refused: that Google account already has an account here.
    if (Platform.OS === 'web' && sessionStorage.getItem(LINKING_KEY)) {
      sessionStorage.removeItem(LINKING_KEY);
      if (/[?&#]error=/.test(window.location.href)) signInWithGoogle(false).catch(() => {});
    }
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user;
      setUser(u ? { id: u.id, name: u.user_metadata?.full_name ?? u.email ?? 'הורה', guest: !!u.is_anonymous } : null);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async () => {
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      return signInWithGoogle(!!data.session?.user.is_anonymous);
    }
    await AsyncStorage.setItem(DEMO_KEY, '1');
    setUser(DEMO_USER);
  }, []);

  const startGuest = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signInAnonymously();
    if (error) throw new Error(authErrorText(error));
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string, isNew: boolean) => {
    if (!supabase) return;
    const credentials = { email: email.trim(), password };
    // The confirmation link brings the parent back to the site, which signs them in.
    const emailRedirectTo = Platform.OS === 'web' ? window.location.origin : 'https://hatzilu.app';
    const { data: current } = await supabase.auth.getSession();
    if (isNew && current.session?.user.is_anonymous) {
      // The guest becomes the new account, games and all. A password can be set only once the address is
      // confirmed, so the link opens the screen for choosing one.
      const { error } = await supabase.auth.updateUser({ email: credentials.email }, { emailRedirectTo: `${emailRedirectTo}/new-password` });
      if (error) throw new Error(authErrorText(error));
      return 'check-email';
    }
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

  const deleteAccount = useCallback(async () => {
    if (supabase) {
      const { error } = await supabase.functions.invoke('delete-account', { body: {} });
      if (error) {
        const body = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
        throw new Error(body?.error ?? 'המחיקה נכשלה. בדקו את החיבור ונסו שוב.');
      }
    }
    // What this device keeps under the app's own keys goes too: all of it in demo mode, and scores,
    // the player's name and other small things with an account.
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('ttg.'));
    await AsyncStorage.multiRemove(keys);
    // The account is gone on the server, so only the session on this device is left to clear.
    if (supabase) await supabase.auth.signOut({ scope: 'local' });
    else setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, demoMode: !supabase, signIn, startGuest, signInWithEmail, resetPassword, setNewPassword, signOut, deleteAccount }),
    [user, loading, signIn, startGuest, signInWithEmail, resetPassword, setNewPassword, signOut, deleteAccount],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
