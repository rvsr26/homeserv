const { Worker } = require('bullmq');
const axios = require('axios');
const { connection } = require('../index');
const User = require('../../models/User');
const Booking = require('../../models/Booking');
const { metrics } = require('../../config/metrics');
const logger = require('../../config/logger');

const ML_URL = process.env.ML_SERVICE_URL || 'http://ml:8000';

const fraudWorker = new Worker('fraud-scans', async (job) => {
  const { userId } = job.data;
  logger.info(`[FraudWorker] Running fraud scan for user ${userId}`);

  // Gather user behavior data
  const [user, bookingStats] = await Promise.all([
    User.findById(userId).select('createdAt loyaltyCredits'),
    Booking.aggregate([
      { $match: { userId: require('mongoose').Types.ObjectId(userId) } },
      {
        $group: {
          _id: null,
          totalBookings: { $sum: 1 },
          cancelledCount: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
          completedCount: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          avgSpend: { $avg: '$totalAmount' },
        },
      },
    ]),
  ]);

  const stats = bookingStats[0] || {};
  const cancelRate = stats.totalBookings > 0
    ? (stats.cancelledCount || 0) / stats.totalBookings
    : 0;

  try {
    const { data } = await axios.post(`${ML_URL}/fraud-check`, {
      userId,
      bookingCount: stats.totalBookings || 0,
      reviewCount: 0,
      cancelRate,
      avgSpend: stats.avgSpend || 0,
    }, { timeout: 5000 });

    if (data.is_fraud) {
      logger.warn(`[FraudWorker] Suspicious activity detected for user ${userId}: score ${data.score}`);
      // Flag account for review — don't auto-ban
      await User.findByIdAndUpdate(userId, {
        'fraudRisk.score': data.score,
        'fraudRisk.flaggedAt': new Date(),
        'fraudRisk.reasons': data.reasons || [],
      });
    }

    return data;
  } catch (err) {
    metrics.mlServiceErrors.inc({ endpoint: 'fraud-check' });
    throw err;
  }
}, {
  connection,
  concurrency: 5,
});

fraudWorker.on('failed', (job, err) => {
  logger.error(`[FraudWorker] Job ${job?.id} failed: ${err.message}`);
});

module.exports = fraudWorker;


// Update: optimization and refinement

// Update: optimization and refinement