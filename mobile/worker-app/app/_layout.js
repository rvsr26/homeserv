import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function WorkerRootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#0A0A0F' },
          headerTintColor: '#F0F0FF',
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: '#0A0A0F' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="auth/login" options={{ title: 'Worker Login' }} />
        <Stack.Screen name="job/[bookingId]" options={{ title: 'Job Details' }} />
        <Stack.Screen name="navigate/[bookingId]" options={{ title: 'Navigate', headerShown: false }} />
      </Stack>
    </>
  );
}
