import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, font, Icon, IconName } from '../../components/ui';
import { Welcome } from '../../components/Welcome';

const icon = (name: IconName) =>
  function TabIcon({ color }: { color: unknown }) {
    return <Icon name={name} size={24} color={String(color)} />;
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
        tabBarInactiveTintColor: '#6B6890',
        tabBarLabelStyle: { fontSize: 12, fontFamily: font.extraBold },
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: '#E2E0F5', height: 76 + bottom, paddingTop: 8, paddingBottom: 8 + bottom },
      }}>
      <Tabs.Screen name="library" options={{ title: 'מאגר מוכן', tabBarIcon: icon('library') }} />
      <Tabs.Screen name="index" options={{ title: 'משחק חדש', tabBarIcon: icon('plus') }} />
      <Tabs.Screen name="mine" options={{ title: 'המשחקים שלי', tabBarIcon: icon('starSolid') }} />
    </Tabs>
    </>
  );
}
