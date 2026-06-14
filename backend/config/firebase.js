const admin = require('firebase-admin');
const logger = require('./logger');

let firebaseApp;

try {
  const serviceAccount = require(process.env.FIREBASE_SERVICE_ACCOUNT_PATH || './serviceAccountKey.json');
  firebaseApp = admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
  logger.info('Firebase Admin initialized');
} catch (err) {
  logger.warn('Firebase Admin not initialized (push notifications disabled):', err.message);
}

/**
 * Send a push notification via FCM
 * @param {string} token - FCM device token
 * @param {string} title - Notification title
 * @param {string} body - Notification body
 * @param {object} data - Optional data payload
 */
const sendPushNotification = async (token, title, body, data = {}) => {
  if (!firebaseApp || !token) return null;

  try {
    const message = {
      token,
      notification: { title, body },
      data: Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, String(v)])
      ),
      android: { priority: 'high' },
      apns: { payload: { aps: { sound: 'default' } } },
    };

    const response = await admin.messaging().send(message);
    logger.info(`Push sent: ${response}`);
    return response;
  } catch (err) {
    logger.warn(`Push notification failed: ${err.message}`);
    return null;
  }
};

module.exports = { sendPushNotification, firebaseApp };


// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement