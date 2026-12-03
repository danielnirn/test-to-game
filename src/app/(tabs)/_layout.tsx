import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, edge, font, Icon, IconName } from '../../components/ui';
import { Welcome } from '../../components/Welcome';

const icon = (name: IconName) =>
  function TabIcon({ color }: { color: unknown }) {
    return <Icon name={name} size={24} color={String(color)} />;
  };

/** The middle tab: a raised yellow "+" that creates a new game. */
function CreateIcon() {
  return (
    <View style={[{ width: 60, height: 60, marginTop: -30, borderRadius: 20, borderWidth: 4, borderColor: '#fff', backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' }, edge(colors.yellowDark, 5)]}>
      <Icon name="plus" size={26} color={colors.yellowInk} />
    </View>
  );
}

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
      <Tabs.Screen name="index" options={{ title: 'מבחן חדש', tabBarIcon: CreateIcon, tabBarLabel: () => null, tabBarAccessibilityLabel: 'מבחן חדש' }} />
      <Tabs.Screen name="mine" options={{ title: 'המבחנים שלי', tabBarIcon: icon('starSolid') }} />
    </Tabs>
    </>
  );
}
