import { Rubik_400Regular, Rubik_500Medium, Rubik_700Bold, Rubik_800ExtraBold, Rubik_900Black, useFonts } from '@expo-google-fonts/rubik';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, I18nManager, Platform, View } from 'react-native';

import { colors } from '../components/ui';
import { AuthProvider, useAuth } from '../lib/auth';

// Paint the page behind the app in the theme's colour, so nothing white shows when the keyboard opens on a phone.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.documentElement.style.backgroundColor = colors.bgTop;
  document.body.style.backgroundColor = colors.bgTop;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.bgTop);
}

// Layout direction is set explicitly in styles, so keep the engine itself LTR on every device.
I18nManager.allowRTL(false);

function Gate() {
  const { user, loading, demoMode, startGuest } = useAuth();
  const [fontsLoaded] = useFonts({ Rubik_400Regular, Rubik_500Medium, Rubik_700Bold, Rubik_800ExtraBold, Rubik_900Black });
  const segments = useSegments();
  const router = useRouter();
  const onLogin = segments[0] === 'login';
  // A child opens a game from a link, without an account; the privacy policy and help are open to everyone too.
  const isPublic = segments[0] === 'k' || segments[0] === 'privacy' || segments[0] === 'support';

  // A visitor tries the app as a guest; the login page is shown only if that fails.
  const starting = useRef(false);
  const [guestFailed, setGuestFailed] = useState(false);
  const needsUser = !user && !onLogin && !isPublic;
  const becomingGuest = needsUser && !demoMode && !guestFailed;
  useEffect(() => {
    if (loading) return;
    if (needsUser) {
      if (!becomingGuest) return router.replace('/login');
      if (!starting.current) {
        starting.current = true;
        startGuest()
          .catch(() => setGuestFailed(true))
          // Ready again once done, so signing out later starts a new guest.
          .finally(() => (starting.current = false));
      }
    }
    // A guest may open the login page to sign up.
    if (user && !user.guest && onLogin) router.replace('/');
  }, [user, loading, onLogin, needsUser, becomingGuest, router, startGuest]);

  // The screens load their data for the user, so they wait until the guest is in.
  if (loading || !fontsLoaded || becomingGuest) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgTop }}>
        <ActivityIndicator size="large" color={colors.blue} />
      </View>
    );
  }
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgTop } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="login" />
      <Stack.Screen name="play/[id]" />
      <Stack.Screen name="k/[code]" />
      <Stack.Screen name="report/[id]" />
      <Stack.Screen name="shop" />
      <Stack.Screen name="new-password" />
      <Stack.Screen name="admin" />
      <Stack.Screen name="privacy" />
      <Stack.Screen name="support" />
    </Stack>
  );
}

/**
 * Mobile browsers open the keyboard over the page and scroll the page to reach the input, which
 * moves the whole app. Keeping the app exactly as tall as the visible area avoids the jump.
 */
function useFitVisibleArea() {
  useEffect(() => {
    const viewport = Platform.OS === 'web' ? window.visualViewport : null;
    const root = Platform.OS === 'web' ? document.getElementById('root') : null;
    if (!viewport || !root) return;
    const fit = () => {
      // Only the keyboard needs a measured height. Otherwise the page's own 100% height follows the
      // browser's toolbars as they hide and show, where a measured one leaves a gap under the tab bar.
      const keyboard = window.innerHeight - viewport.height > 100;
      root.style.height = keyboard ? `${viewport.height}px` : '';
      window.scrollTo(0, 0);
    };
    // Chrome on iPhone reports the size while the keyboard is still closing, which leaves the app
    // short and the tab bar raised. Measure again once the keyboard is gone.
    let later: ReturnType<typeof setTimeout> | undefined;
    const afterKeyboard = () => {
      clearTimeout(later);
      later = setTimeout(fit, 400);
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    window.addEventListener('resize', fit);
    document.addEventListener('focusout', afterKeyboard);
    return () => {
      clearTimeout(later);
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit);
      document.removeEventListener('focusout', afterKeyboard);
    };
  }, []);
}

export default function RootLayout() {
  useFitVisibleArea();
  return (
    <AuthProvider>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
      <Gate />
    </AuthProvider>
  );
}
