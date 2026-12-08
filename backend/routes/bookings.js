const router = require('express').Router();
const { body } = require('express-validator');
const crypto = require('crypto');
const Booking = require('../models/Booking');
const Worker = require('../models/Worker');
const Service = require('../models/Service');
const Notification = require('../models/Notification');
const { authenticate, requireRole } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { calculatePrice } = require('../utils/pricing');
const { dispatchWorker } = require('../utils/dispatch');
const { sendPushNotification } = require('../config/firebase');

// ─────────────────────────────────────
// CREATE BOOKING
// ─────────────────────────────────────
router.post('/',
  authenticate, requireRole('customer', 'user'),
  [
    body('serviceId').isMongoId(),
    body('scheduledAt').isISO8601(),
    body('address').isObject(),
    body('address.line1').notEmpty(),
    body('address.location.coordinates').isArray({ min: 2, max: 2 }),
  ],
  validate,
  async (req, res) => {
    try {
      const { serviceId, scheduledAt, address, pricingTierLabel, problemDescription, isImmediate, promoCode } = req.body;

      const service = await Service.findById(serviceId);
      if (!service || !service.isActive) {
        return res.status(404).json({ success: false, message: 'Service not found' });
      }

      // Promo check
      let promo = null;
      if (promoCode) {
        promo = await require('../models/Promo').findOne({ code: promoCode.toUpperCase(), isActive: true });
      }

      const matchedTier = service.pricingTiers?.find(t => t.label === pricingTierLabel);
      const tierBasePrice = matchedTier ? matchedTier.basePrice : null;

      // Dynamic pricing
      const { 
        baseAmount, dynamicMultiplier, promoDiscount, subscriptionDiscount, 
        taxAmount, totalAmount, platformFee, workerEarning 
      } = await calculatePrice(service, req.user, isImmediate, promo, tierBasePrice);

      const completionOtp = Math.floor(1000 + Math.random() * 9000).toString();

      const booking = await Booking.create({
        userId: req.user.id,
        serviceId,
        serviceName: service.name,
        pricingTierLabel: matchedTier?.label || pricingTierLabel || service.pricingTiers[0]?.label,
        address,
        scheduledAt: new Date(scheduledAt),
        isImmediate: isImmediate || false,
        problemDescription,
        completionOtp,
        baseAmount,
        dynamicMultiplier,
        discountAmount: promoDiscount,
        subscriptionDiscount,
        taxAmount,
        totalAmount,
        platformFee,
        workerEarning,
        razorpayOrderId: req.body.razorpayOrderId, // Passed from frontend after payment
        razorpayPaymentId: req.body.razorpayPaymentId,
        statusHistory: [{ status: 'pending', timestamp: new Date() }],
      });

      if (promo) {
        await require('../models/Promo').findByIdAndUpdate(promo._id, { $inc: { usesCount: 1 } });
      }

      // Try to auto-dispatch for immediate bookings
      if (isImmediate) {
        const [lng, lat] = address.location.coordinates;
        const worker = await dispatchWorker(serviceId, lng, lat);
        if (worker) {
          booking.workerId = worker._id;
          // Notify worker via socket + push
          req.io.to(`worker_${worker._id}`).emit('new_job', { booking });
          await sendPushNotification(worker.fcmToken, 'New Job Alert! 🔔', `${service.name} request near you`);
          await Notification.create({
            recipientId: worker._id,
            recipientType: 'worker',
            title: 'New Job Alert!',
            body: `${service.name} booking near you`,
            type: 'new_job_alert',
            data: { bookingId: booking._id },
          });
        }
      }

      await booking.save();
      res.status(201).json({ success: true, data: booking });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
);

// ─────────────────────────────────────
// GET USER BOOKINGS
// ─────────────────────────────────────
router.get('/my', authenticate, async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const filter = req.actorType === 'worker'
      ? { workerId: req.userId }
      : { userId: req.userId };
    if (status) filter.status = status;

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate('serviceId', 'name icon image')
        .populate('workerId', 'name avatar rating phone')
        .populate('userId', 'name phone')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit)),
      Booking.countDocuments(filter),
    ]);

    res.json({ success: true, data: bookings, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────
// GET AVAILABLE PENDING BOOKINGS (WORKER)
// ─────────────────────────────────────
router.get('/available', authenticate, requireRole('worker'), async (req, res) => {
  try {
    const worker = await Worker.findById(req.userId).select('skills');
    const skillIds = worker?.skills || [];
    const filter = {
      status: 'pending',
      $or: [{ workerId: null }, { workerId: { $exists: false } }, { workerId: req.userId }],
      ...(skillIds.length > 0 && { serviceId: { $in: skillIds } }),
    };

    const bookings = await Booking.find(filter)
      .populate('serviceId', 'name icon')
      .populate('userId', 'name phone')
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ success: true, data: bookings });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────
// GET SINGLE BOOKING
// ─────────────────────────────────────
router.get('/:id', authenticate, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('serviceId')
      .populate('workerId', 'name avatar phone rating location')
      .populate('userId', 'name phone avatar');

    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    const isOwner = booking.userId?._id?.toString() === req.userId;
    const isAssignedWorker = booking.workerId?._id?.toString() === req.userId;
    const isAdmin = req.userRole === 'admin';
    if (!isOwner && !isAssignedWorker && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Unauthorized to view this booking' });
    }

    res.json({ success: true, data: booking });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────
// WORKER ACCEPT / REJECT
// ─────────────────────────────────────
router.patch('/:id/accept', authenticate, requireRole('worker'), async (req, res) => {
  try {
    // Atomic update prevents concurrent workers accepting the same booking
    const booking = await Booking.findOneAndUpdate(
      {
        _id: req.params.id,
        status: 'pending',
        $or: [{ workerId: null }, { workerId: { $exists: false } }, { workerId: req.userId }],
      },
      {
        $set: {
          workerId: req.userId,
          status: 'accepted',
          estimatedArrival: new Date(Date.now() + 20 * 60 * 1000),
        },
        $push: { statusHistory: { status: 'accepted', timestamp: new Date() } },
      },
      { new: true }
    ).populate('userId', 'fcmToken name');

    if (!booking) {
      const exists = await Booking.findById(req.params.id).select('_id');
      if (!exists) return res.status(404).json({ success: false, message: 'Booking not found' });
      return res.status(400).json({ success: false, message: 'Booking no longer available' });
    }

    await Worker.findByIdAndUpdate(req.userId, { isAvailable: false, currentBookingId: booking._id });

    // Notify user
    req.io.to(`user_${booking.userId._id}`).emit('booking_accepted', { bookingId: booking._id, workerId: req.userId });
    req.io.to(`booking_${booking._id}`).emit('booking_accepted', { bookingId: booking._id, workerId: req.userId });
    await sendPushNotification(booking.userId.fcmToken, 'Worker Accepted! 🎉', 'Your service provider is on the way');

    res.json({ success: true, data: booking });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.patch('/:id/reject', authenticate, requireRole('worker'), async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking || booking.workerId?.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    booking.workerId = null;
    booking.status = 'pending';
    await booking.save();
    res.json({ success: true, message: 'Job rejected, reassigning...' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────
// STATUS TRANSITIONS
// ─────────────────────────────────────
const transitionStatus = (fromStatus, toStatus, _role) => async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('userId', 'fcmToken');
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (booking.workerId?.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Not assigned to this booking' });
    }
    if (booking.status !== fromStatus) return res.status(400).json({ success: false, message: `Booking must be in '${fromStatus}' state` });

    booking.status = toStatus;
    booking.statusHistory.push({ status: toStatus, timestamp: new Date(), note: req.body.note });
    if (toStatus === 'in_progress') booking.startedAt = new Date();
    await booking.save();

    req.io.to(`booking_${booking._id}`).emit('status_change', { status: toStatus, bookingId: booking._id });
    res.json({ success: true, data: booking });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

router.patch('/:id/en-route', authenticate, requireRole('worker'), transitionStatus('accepted', 'en_route', 'worker'));
router.patch('/:id/arrived', authenticate, requireRole('worker'), transitionStatus('en_route', 'arrived', 'worker'));
router.patch('/:id/start', authenticate, requireRole('worker'), transitionStatus('arrived', 'in_progress', 'worker'));

// COMPLETE — requires OTP
router.patch('/:id/complete', authenticate, requireRole('worker'), async (req, res) => {
  try {
    const { otp } = req.body;
    const booking = await Booking.findById(req.params.id).populate('userId', 'fcmToken name');
    if (!booking || booking.status !== 'in_progress') {
      return res.status(400).json({ success: false, message: 'Invalid booking state' });
    }
    if (booking.workerId?.toString() !== req.userId) {
      return res.status(403).json({ success: false, message: 'Not assigned to this booking' });
    }
    if (booking.completionOtp && booking.completionOtp !== otp) {
      return res.status(403).json({ success: false, message: 'Invalid OTP' });
    }

    booking.status = 'completed';
    booking.completedAt = new Date();
    booking.statusHistory.push({ status: 'completed', timestamp: new Date() });
    await booking.save();

    // Free up worker
    await Worker.findByIdAndUpdate(req.userId, {
      isAvailable: true, currentBookingId: null,
      $inc: { completedJobs: 1, totalEarnings: booking.workerEarning, pendingPayout: booking.workerEarning },
    });

    req.io.to(`user_${booking.userId._id}`).emit('booking_completed', { bookingId: booking._id });
    await sendPushNotification(booking.userId.fcmToken, 'Service Completed ✅', 'Please rate your experience');

    res.json({ success: true, data: booking });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// CANCEL & REFUND ENGINE
router.patch('/:id/cancel', authenticate, async (req, res) => {
  try {
    const { reason } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Not found' });
    const isAllowed = booking.userId.toString() === req.userId || booking.workerId?.toString() === req.userId || req.userRole === 'admin';
    if (!isAllowed) return res.status(403).json({ success: false, message: 'Unauthorized' });
    
    // Status Logic
    const uncancelableStatuses = ['in_progress', 'completed', 'cancelled', 'disputed'];
    if (uncancelableStatuses.includes(booking.status)) {
      return res.status(400).json({ success: false, message: `Cannot cancel booking in ${booking.status} status` });
    }

    // Refund Logic
    let refundPercentage = 0;
    if (booking.status === 'pending') {
      refundPercentage = 100; // 100% refund if no worker assigned yet
    } else if (['accepted', 'en_route'].includes(booking.status)) {
      refundPercentage = 80; // 80% refund if provider was on the way
    } else if (booking.status === 'arrived') {
      refundPercentage = 0; // No refund if provider already reached
    }

    const refundAmount = Math.floor((booking.totalAmount * refundPercentage) / 100);
    
    // Process Refund via Razorpay if payment exists
    if (refundAmount > 0 && booking.razorpayPaymentId) {
      try {
        const Razorpay = require('razorpay');
        const rzp = new Razorpay({
          key_id: process.env.RAZORPAY_KEY_ID,
          key_secret: process.env.RAZORPAY_KEY_SECRET,
        });

        const refund = await rzp.payments.refund(booking.razorpayPaymentId, {
          amount: refundAmount,
          notes: { reason, bookingId: booking._id.toString() }
        });

        booking.razorpayRefundId = refund.id;
        booking.refundStatus = 'processed';
        booking.refundAmount = refundAmount;

        // Log transaction
        await require('../models/WalletTransaction').create({
          userId: booking.userId,
          bookingId: booking._id,
          amount: refundAmount,
          type: 'refund',
          description: `Refund for booking ${booking.bookingNumber} (${refundPercentage}%)`,
          razorpayRefundId: refund.id
        });
      } catch (err) {
        console.error('Refund failed:', err);
        booking.refundStatus = 'failed';
        // In reality, we'd queue this for manual retry
      }
    }

    booking.status = 'cancelled';
    booking.cancellationReason = reason;
    booking.cancelledBy = req.actorType === 'worker' ? 'worker' : 'user';
    booking.statusHistory.push({ status: 'cancelled', timestamp: new Date(), note: reason });
    await booking.save();

    if (booking.workerId) {
      await Worker.findByIdAndUpdate(booking.workerId, { 
        isAvailable: true, 
        currentBookingId: null,
        $inc: { cancelledJobs: 1 } 
      });
    }

    req.io.to(`booking_${booking._id}`).emit('booking_cancelled', { 
      bookingId: booking._id, 
      reason, 
      refundAmount,
      refundPercentage 
    });

    res.json({ success: true, data: { status: 'cancelled', refundAmount, refundPercentage } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
