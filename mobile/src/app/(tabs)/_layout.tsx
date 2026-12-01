import { Tabs } from 'expo-router/js-tabs';
import { MaterialIcons } from '@expo/vector-icons';
import { colors, fonts } from '@/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.cream },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
        headerTitleAlign: 'left',
        tabBarActiveTintColor: colors.terraText,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.paper, borderTopColor: colors.divider },
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 12 },
        sceneStyle: { backgroundColor: colors.cream },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Início', headerShown: false, tabBarIcon: ({ color, size }) => <MaterialIcons name="home" color={String(color)} size={size} /> }} />
      <Tabs.Screen name="albums" options={{ title: 'Meus álbuns', tabBarLabel: 'Álbuns', tabBarIcon: ({ color, size }) => <MaterialIcons name="photo-library" color={String(color)} size={size} /> }} />
      <Tabs.Screen name="conta" options={{ title: 'Conta e planos', tabBarLabel: 'Conta', tabBarIcon: ({ color, size }) => <MaterialIcons name="person" color={String(color)} size={size} /> }} />
    </Tabs>
  );
}
