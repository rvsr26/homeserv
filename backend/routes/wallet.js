const express = require('express');
const router = express.Router();
const User = require('../models/User');
const WalletTransaction = require('../models/WalletTransaction');
const { authenticate } = require('../middlewares/auth');
const Razorpay = require('razorpay');
const crypto = require('crypto');

const rzp = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

/**
 * @route   GET /api/wallet/history
 * @desc    Get wallet transaction history
 * @access  Private
 */
router.get('/history', authenticate, async (req, res) => {
  try {
    const transactions = await WalletTransaction.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50);
    
    res.json({ success: true, data: transactions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * @route   POST /api/wallet/topup
 * @desc    Initiate wallet topup via Razorpay
 * @access  Private
 */
router.post('/topup', authenticate, async (req, res) => {
  const { amount } = req.body; // in paise
  if (!amount || amount < 10000) { // Min topup ₹100
    return res.status(400).json({ success: false, message: 'Minimum topup is ₹100' });
  }

  try {
    const options = {
      amount,
      currency: 'INR',
      receipt: `topup_${Date.now()}`,
      notes: { userId: req.user.id, type: 'wallet_topup' }
    };

    const order = await rzp.orders.create(options);
    res.json({ success: true, data: order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * @route   POST /api/wallet/verify-topup
 * @desc    Verify Razorpay payment and credit wallet
 * @access  Private
 */
router.post('/verify-topup', authenticate, async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, amount } = req.body;

  const sign = razorpay_order_id + "|" + razorpay_payment_id;
  const expectedSign = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(sign.toString())
    .digest("hex");

  if (expectedSign !== razorpay_signature) {
    return res.status(400).json({ success: false, message: "Invalid payment signature" });
  }

  try {
    // Credit wallet
    const user = await User.findById(req.user.id);
    user.walletBalance = (user.walletBalance || 0) + amount;
    await user.save();

    // Create transaction record
    await WalletTransaction.create({
      userId: req.user.id,
      amount,
      type: 'topup',
      description: 'Wallet top-up via Razorpay',
      razorpayPaymentId: razorpay_payment_id,
      status: 'completed'
    });

    res.json({ success: true, balance: user.walletBalance });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
