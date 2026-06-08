const { Worker } = require('bullmq');
const { connection } = require('../index');
const Notification = require('../../models/Notification');
const User = require('../../models/User');
const WorkerModel = require('../../models/Worker');
const { sendPushNotification } = require('../../config/firebase');
const logger = require('../../config/logger');

const notificationWorker = new Worker('notifications', async (job) => {
  const { recipientId, recipientType, title, body, type, data, fcmToken } = job.data;
  
  logger.info(`[NotificationWorker] Processing job ${job.id}: ${type} for ${recipientId}`);

  // 1. Save to DB
  const notification = await Notification.create({
    recipientId,
    recipientType,
    title,
    body,
    type: type || 'system',
    data: data || {},
    sentViaPush: false,
  });

  // 2. Send push notification
  let token = fcmToken;
  if (!token) {
    // Fetch token if not provided
    const Model = recipientType === 'worker' ? WorkerModel : User;
    const entity = await Model.findById(recipientId).select('fcmToken');
    token = entity?.fcmToken;
  }

  if (token) {
    try {
      await sendPushNotification(token, title, body);
      await Notification.findByIdAndUpdate(notification._id, { sentViaPush: true });
      logger.info(`[NotificationWorker] Push sent for job ${job.id}`);
    } catch (err) {
      logger.warn(`[NotificationWorker] Push failed for job ${job.id}: ${err.message}`);
      // Don't throw — DB notification was saved, push failure is non-critical
    }
  }

  return { notificationId: notification._id.toString() };
}, {
  connection,
  concurrency: 10, // Process 10 notifications concurrently
});

notificationWorker.on('failed', (job, err) => {
  logger.error(`[NotificationWorker] Job ${job?.id} failed permanently: ${err.message}`);
});

module.exports = notificationWorker;


// Update: optimization and refinement