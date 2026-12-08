const router = require('express').Router();
const User = require('../models/User');
const Worker = require('../models/Worker');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const Review = require('../models/Review');
const Service = require('../models/Service');
const { authenticate, requireRole } = require('../middlewares/auth');

// All admin routes require authentication + admin role
router.use(authenticate, requireRole('admin'));

// ─────────────────────────────────────
// DASHBOARD OVERVIEW
// ─────────────────────────────────────
router.get('/dashboard', async (_req, res) => {
  try {
    const [users, workers, bookings, revenue, pendingWorkers] = await Promise.all([
      User.countDocuments({ isActive: true }),
      Worker.countDocuments({ approvalStatus: 'approved' }),
      Booking.countDocuments(),
      Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$amount' }, fee: { $sum: '$platformFee' } } }]),
      Worker.countDocuments({ approvalStatus: 'pending' }),
    ]);

    const revenueData = revenue[0] || { total: 0, fee: 0 };
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const todayBookings = await Booking.countDocuments({ createdAt: { $gte: todayStart } });

    res.json({
      success: true,
      data: {
        totalUsers: users,
        totalWorkers: workers,
        totalBookings: bookings,
        totalRevenuePaise: revenueData.total,
        platformFeePaise: revenueData.fee,
        pendingWorkerApprovals: pendingWorkers,
        todayBookings,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────
// USER MANAGEMENT
// ─────────────────────────────────────
router.get('/users', async (req, res) => {
  try {
    const { q, page = 1, limit = 20 } = req.query;
    const filter = q ? { $or: [{ name: new RegExp(q, 'i') }, { phone: new RegExp(q, 'i') }] } : {};
    const [users, total] = await Promise.all([
      User.find(filter).select('-passwordHash -refreshToken').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit)),
      User.countDocuments(filter),
    ]);
    res.json({ success: true, data: users, total });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.patch('/users/:id/ban', async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ success: true, message: 'User banned' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────
// WORKER MANAGEMENT
// ─────────────────────────────────────
router.get('/workers', async (req, res) => {
  try {
    const { status, q, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.approvalStatus = status;
    if (q) filter.$or = [{ name: new RegExp(q, 'i') }, { phone: new RegExp(q, 'i') }];

    const [workers, total] = await Promise.all([
      Worker.find(filter)
        .select('-passwordHash -refreshToken -bankDetails')
        .populate('skills', 'name slug')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit)),
      Worker.countDocuments(filter),
    ]);
    res.json({ success: true, data: workers, total });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.patch('/workers/:id/approve', async (req, res) => {
  try {
    await Worker.findByIdAndUpdate(req.params.id, { approvalStatus: 'approved', isActive: true });
    res.json({ success: true, message: 'Worker approved' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.patch('/workers/:id/reject', async (req, res) => {
  try {
    const { reason } = req.body;
    await Worker.findByIdAndUpdate(req.params.id, { approvalStatus: 'rejected', rejectionReason: reason });
    res.json({ success: true, message: 'Worker rejected' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.patch('/workers/:id/badges', async (req, res) => {
  try {
    const { badges } = req.body; // e.g. ['verified', 'elite']
    const worker = await Worker.findByIdAndUpdate(req.params.id, { verificationBadges: badges }, { new: true });
    res.json({ success: true, data: worker.verificationBadges });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────
// BOOKINGS MANAGEMENT
// ─────────────────────────────────────
router.get('/bookings', async (req, res) => {
  try {
    const { status, page = 1, limit = 20, from, to } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (from || to) filter.scheduledAt = {};
    if (from) filter.scheduledAt.$gte = new Date(from);
    if (to) filter.scheduledAt.$lte = new Date(to);

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate('userId', 'name phone')
        .populate('workerId', 'name phone')
        .populate('serviceId', 'name')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit)),
      Booking.countDocuments(filter),
    ]);

    res.json({ success: true, data: bookings, total });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.patch('/bookings/:id/dispute', async (req, res) => {
  try {
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      {
        $set: { status: 'disputed' },
        $push: { statusHistory: { status: 'disputed', timestamp: new Date(), note: req.body?.note || 'Dispute flagged by admin' } },
      },
      { new: true }
    );
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    res.json({ success: true, message: 'Booking marked as disputed', data: booking });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────
// ANALYTICS
// ─────────────────────────────────────
router.get('/analytics/revenue', async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const since = new Date(Date.now() - Number(days) * 24 * 60 * 60 * 1000);

    const daily = await Payment.aggregate([
      { $match: { status: 'paid', createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$amount' },
          fee: { $sum: '$platformFee' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({ success: true, data: daily });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/analytics/top-workers', async (req, res) => {
  try {
    const workers = await Worker.find({ approvalStatus: 'approved' })
      .sort({ rating: -1, completedJobs: -1 })
      .limit(10)
      .select('name rating completedJobs totalEarnings');
    res.json({ success: true, data: workers });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/analytics/revenue-by-city', async (req, res) => {
  try {
    const data = await Booking.aggregate([
      { $group: { _id: '$address.city', totalRevenue: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      { $sort: { totalRevenue: -1 } },
      { $project: { city: '$_id', totalRevenue: 1, count: 1, _id: 0 } }
    ]);
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
