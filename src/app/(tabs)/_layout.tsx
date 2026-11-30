import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, font } from '../../components/ui';
import { Welcome } from '../../components/Welcome';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.45 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  // Room for the phone's home indicator, so the labels are never cut.
  const { bottom } = useSafeAreaInsets();
  return (
    <>
    <Welcome />
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 12, fontFamily: font.medium },
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border, height: 70 + bottom, paddingTop: 6, paddingBottom: 8 + bottom },
      }}>
      <Tabs.Screen name="library" options={{ title: 'מאגר מוכן', tabBarIcon: icon('📚') }} />
      <Tabs.Screen name="mine" options={{ title: 'המבחנים שלי', tabBarIcon: icon('⭐') }} />
      <Tabs.Screen name="index" options={{ title: 'מבחן חדש', tabBarIcon: icon('✨') }} />
    </Tabs>
    </>
  );
}
