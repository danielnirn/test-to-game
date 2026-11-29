import { Tabs } from 'expo-router';
import { Text } from 'react-native';

import { colors } from '../../components/ui';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerTitleAlign: 'center',
        tabBarActiveTintColor: colors.primary,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}>
      <Tabs.Screen name="library" options={{ title: 'מאגר מוכן', tabBarIcon: icon('📚') }} />
      <Tabs.Screen name="mine" options={{ title: 'המבחנים שלי', tabBarIcon: icon('⭐') }} />
      <Tabs.Screen name="index" options={{ title: 'יצירת משחקון', tabBarIcon: icon('✨') }} />
    </Tabs>
  );
}
