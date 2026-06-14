import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function WorkerTabsLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size, focused }) => {
          const icons = { index: 'flash', jobs: 'briefcase', earnings: 'wallet', profile: 'person' };
          const name = icons[route.name] || 'ellipse';
          return <Ionicons name={focused ? name : `${name}-outline`} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#2DD4BF',
        tabBarInactiveTintColor: '#606080',
        tabBarStyle: { backgroundColor: '#111118', borderTopColor: 'rgba(255,255,255,0.08)', paddingBottom: 8, paddingTop: 8, height: 64 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        headerStyle: { backgroundColor: '#0A0A0F' },
        headerTintColor: '#F0F0FF',
        headerTitleStyle: { fontWeight: '700' },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Dashboard' }} />
      <Tabs.Screen name="jobs" options={{ title: 'Jobs' }} />
      <Tabs.Screen name="earnings" options={{ title: 'Earnings' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
