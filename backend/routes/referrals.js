const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Referral = require('../models/Referral');
const User = require('../models/User');
const { authenticate } = require('../middlewares/auth');
const { enqueue } = require('../queues');
const logger = require('../config/logger');

/**
 * Generate a unique 8-char referral code for a user.
 */
const generateCode = (userId) => {
  return 'REF' + crypto.createHash('sha256')
    .update(userId.toString())
    .digest('hex')
    .substring(0, 6)
    .toUpperCase();
};

/**
 * @route   GET /api/referrals/my-code
 * @desc    Get current user's referral code and link
 * @access  Private
 */
router.get('/my-code', authenticate, async (req, res) => {
  try {
    const userId = req.user._id;
    const code = generateCode(userId);

    // Ensure referral record exists for this user
    let referral = await Referral.findOne({ referrerId: userId, refereeId: null });
    if (!referral) {
      referral = await Referral.create({
        referrerId: userId,
        code,
        status: 'pending',
      });
    }

    const stats = await Referral.aggregate([
      { $match: { referrerId: userId, refereeId: { $ne: null } } },
      {
        $group: {
          _id: null,
          totalReferrals: { $sum: 1 },
          completedReferrals: {
            $sum: { $cond: [{ $eq: ['$status', 'first_booking_completed'] }, 1, 0] }
          },
          totalEarned: {
            $sum: { $cond: [{ $ne: ['$rewardedAt', null] }, '$referrerReward', 0] }
          },
        },
      },
    ]);

    res.json({
      success: true,
      data: {
        code,
        shareLink: `https://homeserv.app/join?ref=${code}`,
        referrerReward: '₹100',
        refereeReward: '₹100',
        stats: stats[0] || { totalReferrals: 0, completedReferrals: 0, totalEarned: 0 },
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * @route   POST /api/referrals/apply
 * @desc    Apply a referral code during/after signup
 * @access  Private
 */
router.post('/apply', authenticate, async (req, res) => {
  try {
    const { code } = req.body;
    const refereeId = req.user._id;

    // Can't refer yourself
    const referral = await Referral.findOne({ code: code.toUpperCase() });
    if (!referral) {
      return res.status(404).json({ success: false, message: 'Invalid referral code' });
    }
    if (referral.referrerId.toString() === refereeId.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot use your own referral code' });
    }

    // Check not already referred
    const existing = await Referral.findOne({ refereeId });
    if (existing) {
      return res.status(400).json({ success: false, message: 'You have already used a referral code' });
    }

    // Update referral record
    referral.refereeId = refereeId;
    referral.status = 'signup_completed';
    referral.signupAt = new Date();
    await referral.save();

    // Give referee their signup bonus immediately
    await User.findByIdAndUpdate(refereeId, { $inc: { wallet: referral.refereeReward } });

    // Notify referee
    await enqueue.notification({
      recipientId: refereeId.toString(),
      recipientType: 'user',
      title: '🎁 Welcome Bonus!',
      body: `You received ₹${referral.refereeReward / 100} in your wallet for joining via referral!`,
      type: 'promotion',
    });

    logger.info(`[Referral] Code ${code} applied by user ${refereeId}`);
    res.json({ success: true, message: `Referral applied! ₹${referral.refereeReward / 100} added to your wallet.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * Internal function called after booking completion to award referrer.
 * Called from booking completion handler.
 */
const processReferralReward = async (userId) => {
  try {
    const referral = await Referral.findOne({
      refereeId: userId,
      status: 'signup_completed',
    });
    if (!referral) return;

    // Award referrer
    await User.findByIdAndUpdate(referral.referrerId, { $inc: { wallet: referral.referrerReward } });

    referral.status = 'first_booking_completed';
    referral.firstBookingAt = new Date();
    referral.rewardedAt = new Date();
    await referral.save();

    await enqueue.notification({
      recipientId: referral.referrerId.toString(),
      recipientType: 'user',
      title: '🥂 Referral Reward!',
      body: `Your friend completed their first booking! ₹${referral.referrerReward / 100} added to your wallet.`,
      type: 'promotion',
    });

    logger.info(`[Referral] Reward paid to ${referral.referrerId} for referring ${userId}`);
  } catch (err) {
    logger.error(`[Referral] Error processing reward: ${err.message}`);
  }
};

module.exports = router;
module.exports.processReferralReward = processReferralReward;



// Update: optimization and refinement

// Update: optimization and refinement