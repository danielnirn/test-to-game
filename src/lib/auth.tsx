import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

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
  signInWithEmail(email: string, password: string): Promise<void>;
  /** Creates an account. Resolves to 'confirm' when the parent must confirm their email first. */
  signUpWithEmail(email: string, password: string): Promise<'signed-in' | 'confirm'>;
  signOut(): Promise<void>;
}

/** Hebrew message for the sign-in errors parents are likely to hit. */
function authMessage(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'האימייל או הסיסמה שגויים';
  if (/email not confirmed/i.test(message)) return 'צריך לאשר את האימייל לפני הכניסה. בדקו את תיבת הדואר';
  if (/already registered/i.test(message)) return 'כבר יש חשבון עם האימייל הזה';
  if (/password should be at least/i.test(message)) return 'הסיסמה קצרה מדי (לפחות 6 תווים)';
  if (/valid email|invalid format/i.test(message)) return 'כתובת האימייל לא תקינה';
  if (/rate limit/i.test(message)) return 'יותר מדי ניסיונות, נסו שוב בעוד כמה דקות';
  return 'ההתחברות נכשלה, נסו שוב';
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

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!supabase) return;
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(authMessage(error.message));
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'signed-in' as const;
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) throw new Error(authMessage(error.message));
    return data.session ? ('signed-in' as const) : ('confirm' as const);
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
      return;
    }
    await AsyncStorage.removeItem(DEMO_KEY);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, demoMode: !supabase, signIn, signInWithEmail, signUpWithEmail, signOut }),
    [user, loading, signIn, signInWithEmail, signUpWithEmail, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
