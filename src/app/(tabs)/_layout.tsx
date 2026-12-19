import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, font, Icon, IconName } from '../../components/ui';
import { Welcome } from '../../components/Welcome';
import { useKeyboardOpen } from '../../lib/useKeyboardOpen';

// The open tab sits on a purple chunky tile, like a button in the games.
const icon = (name: IconName) =>
  function TabIcon({ color, focused }: { color: unknown; focused: boolean }) {
    return (
      <View style={[styles.icon, focused && styles.on]}>
        <Icon name={name} size={22} color={focused ? '#fff' : String(color)} />
      </View>
    );
  };

const styles = StyleSheet.create({
  icon: { width: 60, height: 34, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: colors.purple, borderWidth: 3, borderColor: colors.ink, boxShadow: `inset 0 -3px 0 ${colors.purpleDark}` },
});

export default function TabsLayout() {
  // Room for the phone's home indicator, so the labels are never cut.
  const { bottom } = useSafeAreaInsets();
  // In the app the keyboard covers the bar. In a browser the bar would sit on top of it and take the room.
  const covered = useKeyboardOpen() && Platform.OS === 'web';
  return (
    <>
    <Welcome />
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 12, fontFamily: font.bold },
        tabBarStyle: { backgroundColor: colors.bar, borderTopColor: colors.ink, borderTopWidth: 3, height: 76 + bottom, paddingTop: 8, paddingBottom: 8 + bottom, ...(covered && { display: 'none' }) },
      }}>
      <Tabs.Screen name="library" options={{ title: 'מאגר מוכן', tabBarIcon: icon('library') }} />
      <Tabs.Screen name="index" options={{ title: 'משחק חדש', tabBarIcon: icon('plus') }} />
      <Tabs.Screen name="mine" options={{ title: 'המשחקים שלי', tabBarIcon: icon('starSolid') }} />
    </Tabs>
    </>
  );
}
