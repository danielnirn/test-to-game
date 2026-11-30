import { Rubik_400Regular, Rubik_500Medium, Rubik_700Bold, Rubik_800ExtraBold, useFonts } from '@expo-google-fonts/rubik';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, I18nManager, View } from 'react-native';

import { colors } from '../components/ui';
import { AuthProvider, useAuth } from '../lib/auth';

// Layout direction is set explicitly in styles, so keep the engine itself LTR on every device.
I18nManager.allowRTL(false);

function Gate() {
  const { user, loading } = useAuth();
  const [fontsLoaded] = useFonts({ Rubik_400Regular, Rubik_500Medium, Rubik_700Bold, Rubik_800ExtraBold });
  const segments = useSegments();
  const router = useRouter();
  const onLogin = segments[0] === 'login';
  // A child opens a game from a link, without an account.
  const isPublic = segments[0] === 'k';

  useEffect(() => {
    if (loading) return;
    if (!user && !onLogin && !isPublic) router.replace('/login');
    if (user && onLogin) router.replace('/');
  }, [user, loading, onLogin, isPublic, router]);

  if (loading || !fontsLoaded) {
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
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Gate />
    </AuthProvider>
  );
}
