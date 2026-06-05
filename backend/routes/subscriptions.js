const router = require('express').Router();
const Razorpay = require('razorpay');
const Subscription = require('../models/Subscription');
const User = require('../models/User');
const { authenticate } = require('../middlewares/auth');

const PLANS = {
  silver: {
    name: 'Silver Plan',
    price: 49900,       // ₹499/month in paise
    discountRate: 0.10,
    freeVisits: 1,
    priorityBooking: false,
    features: ['10% discount on all services', '1 free visit/month', 'Priority support'],
  },
  gold: {
    name: 'Gold Plan',
    price: 99900,       // ₹999/month in paise
    discountRate: 0.20,
    freeVisits: 3,
    priorityBooking: true,
    features: ['20% discount on all services', '3 free visits/month', 'Priority booking', 'Dedicated support'],
  },
};

router.get('/plans', (_req, res) => res.json({ success: true, data: PLANS }));

router.post('/subscribe', authenticate, async (req, res) => {
  try {
    const { plan } = req.body;
    if (!PLANS[plan]) return res.status(400).json({ success: false, message: 'Invalid plan' });

    const planDetails = PLANS[plan];
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    const order = await razorpay.orders.create({
      amount: planDetails.price,
      currency: 'INR',
      receipt: `sub_${req.userId}_${plan}`,
    });

    res.json({ success: true, data: { orderId: order.id, amount: planDetails.price, plan, planDetails, keyId: process.env.RAZORPAY_KEY_ID } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/activate', authenticate, async (req, res) => {
  try {
    const { plan, razorpayOrderId, razorpayPaymentId } = req.body;
    const planDetails = PLANS[plan];
    if (!planDetails) return res.status(400).json({ success: false, message: 'Invalid plan' });

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await Promise.all([
      Subscription.create({ userId: req.userId, plan, planDetails, expiresAt }),
      User.findByIdAndUpdate(req.userId, { 'subscription.plan': plan, 'subscription.expiresAt': expiresAt }),
    ]);

    res.json({ success: true, message: 'Subscription activated', expiresAt });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/my', authenticate, async (req, res) => {
  try {
    const sub = await Subscription.findOne({ userId: req.userId, status: 'active' }).sort({ createdAt: -1 });
    res.json({ success: true, data: sub });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
