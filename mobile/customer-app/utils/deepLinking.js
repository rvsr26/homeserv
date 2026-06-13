import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

/**
 * Deep linking configuration for Expo Router.
 * Maps app URLs and push notification data to screen navigation.
 */

export const linking = {
  prefixes: ['homeserv://', 'https://homeserv.app'],
  config: {
    screens: {
      '(tabs)': {
        screens: {
          index: 'home',
          bookings: 'bookings',
          wallet: 'wallet',
          profile: 'profile',
        },
      },
      'services/:slug': 'service/:slug',
      'book': {
        path: 'book',
        parse: {
          serviceId: (id) => id,
          promoCode: (code) => code?.toUpperCase(),
        },
      },
      'tracking/:bookingId': 'tracking/:bookingId',
      'chat/:bookingId': 'chat/:bookingId',
      'review/:bookingId': 'review/:bookingId',
    },
  },
};

/**
 * Handle push notification deep links.
 * Called from notification press handlers in _layout.js
 */
export const handleNotificationNavigation = (notification) => {
  const data = notification?.request?.content?.data;
  if (!data) return;

  switch (data.type) {
    case 'new_job_alert':
    case 'booking_accepted':
    case 'worker_en_route':
    case 'worker_arrived':
    case 'booking_completed':
    case 'booking_cancelled':
      if (data.bookingId) {
        router.push(`/tracking/${data.bookingId}`);
      }
      break;
    
    case 'payment_success':
    case 'refund_processed':
      router.push('/wallet');
      break;

    case 'review_request':
      if (data.bookingId) {
        router.push(`/review/${data.bookingId}`);
      }
      break;

    case 'promotion':
      if (data.promoCode) {
        router.push({ pathname: '/book', params: { promoCode: data.promoCode } });
      } else {
        router.push('/');
      }
      break;

    default:
      break;
  }
};

/**
 * Configure notification handler behavior.
 * Call this in app startup.
 */
export const setupNotificationHandlers = () => {
  // Show notification even when app is in foreground
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
};

