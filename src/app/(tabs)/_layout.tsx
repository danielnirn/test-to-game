import { Tabs } from 'expo-router';
import { Text } from 'react-native';

import { colors, font } from '../../components/ui';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.45 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerTitleAlign: 'center',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bgTop },
        headerTitleStyle: { fontFamily: font.bold, fontSize: 20, color: colors.text },
        sceneStyle: { backgroundColor: colors.bg },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 12, fontFamily: font.medium },
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border, height: 64, paddingTop: 6, paddingBottom: 8 },
      }}>
      <Tabs.Screen name="library" options={{ title: 'מאגר מוכן', tabBarIcon: icon('📚') }} />
      <Tabs.Screen name="mine" options={{ title: 'המבחנים שלי', tabBarIcon: icon('⭐') }} />
      <Tabs.Screen name="index" options={{ title: 'יצירת מבחן חדש', tabBarLabel: 'מבחן חדש', tabBarIcon: icon('✨') }} />
    </Tabs>
  );
}
