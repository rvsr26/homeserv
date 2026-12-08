const express = require('express');
const router = express.Router();
const Razorpay = require('razorpay');
const crypto = require('crypto');
const Payment = require('../models/Payment');
const Booking = require('../models/Booking');
const User = require('../models/User');
const { authenticate } = require('../middlewares/auth');

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// POST /api/payments/create-order
router.post('/create-order', authenticate, async (req, res) => {
  try {
    const { bookingId } = req.body;
    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (booking.userId.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    const receipt = `rcpt_${booking.bookingNumber}`;
    const order = await razorpay.orders.create({
      amount: booking.totalAmount,  // paise
      currency: 'INR',
      receipt,
      notes: { bookingId: bookingId.toString(), userId: req.userId },
    });

    const payment = await Payment.create({
      bookingId,
      userId: req.userId,
      razorpayOrderId: order.id,
      amount: booking.totalAmount,
      platformFee: booking.platformFee,
      workerEarning: booking.workerEarning,
      receipt,
    });

    res.json({
      success: true,
      data: {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
        paymentId: payment._id,
        receipt,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/payments/verify
router.post('/verify', authenticate, async (req, res) => {
  try {
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature, bookingId } = req.body;

    // Signature verification
    const expectedSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (expectedSig !== razorpaySignature) {
      return res.status(400).json({ success: false, message: 'Payment signature invalid' });
    }

    const payment = await Payment.findOneAndUpdate(
      { razorpayOrderId },
      { razorpayPaymentId, razorpaySignature, status: 'paid' },
      { new: true }
    );

    await Booking.findByIdAndUpdate(bookingId, { status: 'pending' }); // booking becomes active after payment

    // Emit payment success
    req.io.to(`user_${req.userId}`).emit('payment_success', { bookingId, paymentId: payment._id });

    res.json({ success: true, message: 'Payment verified', data: payment });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/payments/webhook — Razorpay webhook
router.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  try {
    const sig = req.headers['x-razorpay-signature'];
    const body = req.body.toString();
    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest('hex');

    if (sig !== expected) return res.status(400).send('Invalid signature');

    const event = JSON.parse(body);
    if (event.event === 'payment.failed') {
      Payment.findOneAndUpdate(
        { razorpayOrderId: event.payload.payment.entity.order_id },
        { status: 'failed' }
      ).catch(console.error);
    }

    res.json({ status: 'ok' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/payments/refund
router.post('/refund', authenticate, async (req, res) => {
  try {
    const { paymentId, reason } = req.body;
    const payment = await Payment.findById(paymentId);
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' });
    if (payment.userId.toString() !== req.userId && req.userRole !== 'admin') {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }
    if (payment.status !== 'paid') {
      return res.status(400).json({ success: false, message: 'Not eligible for refund' });
    }

    const refund = await razorpay.payments.refund(payment.razorpayPaymentId, {
      amount: payment.amount,
      notes: { reason },
    });

    await Payment.findByIdAndUpdate(paymentId, {
      status: 'refunded',
      'refund.razorpayRefundId': refund.id,
      'refund.amount': refund.amount,
      'refund.reason': reason,
      'refund.processedAt': new Date(),
    });

    res.json({ success: true, message: 'Refund initiated', refundId: refund.id });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/payments/history
router.get('/history', authenticate, async (req, res) => {
  try {
    const payments = await Payment.find({ userId: req.userId })
      .populate('bookingId', 'bookingNumber serviceName scheduledAt')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: payments });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
