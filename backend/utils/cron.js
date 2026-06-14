const cron = require('node-cron');
const { recomputeAllWorkerScores } = require('../utils/dispatch');
const Subscription = require('../models/Subscription');
const User = require('../models/User');
const logger = require('../config/logger');

// Recompute worker scores every hour
cron.schedule('0 * * * *', async () => {
  logger.info('[CRON] Recomputing worker scores...');
  try {
    await recomputeAllWorkerScores();
    logger.info('[CRON] Worker scores updated');
  } catch (err) {
    logger.error(`[CRON] Worker score error: ${err.message}`);
  }
});

// Expire subscriptions daily at midnight
cron.schedule('0 0 * * *', async () => {
  logger.info('[CRON] Expiring subscriptions...');
  try {
    const expired = await Subscription.updateMany(
      { status: 'active', expiresAt: { $lt: new Date() } },
      { status: 'expired' }
    );
    // Reset user plan
    if (expired.modifiedCount > 0) {
      const expiredSubs = await Subscription.find({ status: 'expired', expiresAt: { $lt: new Date() } });
      const userIds = expiredSubs.map(s => s.userId);
      await User.updateMany({ _id: { $in: userIds } }, { 'subscription.plan': 'free' });
    }
    logger.info(`[CRON] ${expired.modifiedCount} subscriptions expired`);
  } catch (err) {
    logger.error(`[CRON] Subscription expiry error: ${err.message}`);
  }
});

// Daily Predictive Maintenance Reminders
cron.schedule('0 10 * * *', async () => {
  logger.info('[CRON] Enqueueing daily predictive maintenance checks...');
  try {
    const Booking = require('../models/Booking');
    const { enqueue } = require('../queues');

    // Find latest unique bookings for each user/service pair
    const latestBookings = await Booking.aggregate([
      { $match: { status: 'completed' } },
      { $sort: { completedAt: -1 } },
      { $group: {
        _id: { userId: '$userId', serviceId: '$serviceId' },
        lastBookingDate: { $first: '$completedAt' },
        serviceName: { $first: '$serviceName' },
        userId: { $first: '$userId' }
      }}
    ]);

    for (const b of latestBookings) {
      // Offload work to BullMQ queue
      await enqueue.maintenanceCheck({
        userId: b.userId.toString(),
        serviceSlug: b.serviceName.toLowerCase().replace(/\s+/g, '-'),
        lastServiceDate: b.lastBookingDate.toISOString(),
        serviceName: b.serviceName,
        serviceId: b._id.serviceId.toString()
      });
    }
    
    logger.info(`[CRON] Enqueued ${latestBookings.length} maintenance tasks`);
  } catch (err) {
    logger.error(`[CRON] Maintenance job error: ${err.message}`);
  }
});

module.exports = {};


// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement