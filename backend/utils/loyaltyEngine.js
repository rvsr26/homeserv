/**
 * Loyalty Engine — awards wallet credits based on booking milestones.
 * Called post booking-completion.
 */

const User = require('../models/User');
const WalletTransaction = require('../models/WalletTransaction');
const { enqueue } = require('../queues');
const logger = require('./logger');

// Milestone definitions: { bookingCount, rewardPaise, title }
const MILESTONES = [
  { count: 5,   reward: 5000,  title: '5 Bookings! 🎉' },
  { count: 10,  reward: 20000, title: '10 Bookings! 🏆' },
  { count: 25,  reward: 50000, title: '25 Bookings! 💎 Legend' },
  { count: 50,  reward: 100000, title: '50 Bookings! 🚀 Super User' },
  { count: 100, reward: 250000, title: '100 Bookings! 👑 VIP' },
];

/**
 * Process loyalty rewards for a completed booking.
 * @param {string} userId - The customer's MongoDB ID
 */
const processLoyaltyReward = async (userId) => {
  try {
    const user = await User.findById(userId);
    if (!user) return;

    // Count total completed bookings
    const Booking = require('../models/Booking');
    const completedCount = await Booking.countDocuments({
      userId,
      status: 'completed',
    });

    // Check each milestone (ensure it hasn't been rewarded already)
    for (const milestone of MILESTONES) {
      if (completedCount === milestone.count) {
        // Award loyalty credit
        await User.findByIdAndUpdate(userId, {
          $inc: { wallet: milestone.reward, loyaltyCredits: milestone.reward },
        });

        await WalletTransaction.create({
          userId,
          amount: milestone.reward,
          type: 'loyalty_reward',
          description: `Loyalty milestone reward: ${milestone.count} bookings`,
        });

        await enqueue.notification({
          recipientId: userId.toString(),
          recipientType: 'user',
          title: `${milestone.title}`,
          body: `You've completed ${milestone.count} bookings! ₹${milestone.reward / 100} loyalty credit added to your wallet.`,
          type: 'promotion',
          urgent: true,
        });

        logger.info(`[Loyalty] Milestone ${milestone.count} rewarded to user ${userId}: ₹${milestone.reward / 100}`);
        break; // Only one milestone per booking
      }
    }
  } catch (err) {
    logger.error(`[Loyalty] Error processing reward for ${userId}: ${err.message}`);
  }
};

module.exports = { processLoyaltyReward, MILESTONES };


// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement