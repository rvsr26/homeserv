import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { setupNotificationHandlers, handleNotificationNavigation } from '../utils/deepLinking';

export default function RootLayout() {
  useEffect(() => {
    // 1. Setup notification behavior (foreground alerts etc.)
    setupNotificationHandlers();

    // 2. Handle notifications received while app is running
    const subscription = Notifications.addNotificationResponseReceivedListener(response => {
      handleNotificationNavigation(response.notification);
    });

    // 3. Check for initial notification (app opened from cold start)
    Notifications.getLastNotificationResponseAsync().then(response => {
      if (response) {
        handleNotificationNavigation(response.notification);
      }
    });

    return () => subscription.remove();
  }, []);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#0A0A0F' },
          headerTintColor: '#F0F0FF',
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: '#0A0A0F' },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="auth/login" options={{ title: 'Sign In', headerBackTitle: '' }} />
        <Stack.Screen name="auth/signup" options={{ title: 'Create Account', headerBackTitle: '' }} />
        <Stack.Screen name="services/[slug]" options={{ title: 'Service Details' }} />
        <Stack.Screen name="book/index" options={{ title: 'Book Service', presentation: 'modal' }} />
        <Stack.Screen name="tracking/[bookingId]" options={{ title: 'Live Tracking', headerShown: false }} />
        <Stack.Screen name="review/[bookingId]" options={{ title: 'Rate Experience' }} />
        <Stack.Screen name="chat/[bookingId]" options={{ title: 'Chat', headerShown: false }} />
      </Stack>
    </>
  );
}
