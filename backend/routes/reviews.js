const router = require('express').Router();
const { body } = require('express-validator');
const Review = require('../models/Review');
const Booking = require('../models/Booking');
const Worker = require('../models/Worker');
const { authenticate } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const axios = require('axios');

// POST /api/reviews — create review after booking
router.post('/',
  authenticate,
  [
    body('bookingId').isMongoId(),
    body('rating').isInt({ min: 1, max: 5 }),
    body('comment').optional().isString().isLength({ max: 1000 }),
  ],
  validate,
  async (req, res) => {
    try {
      const { bookingId, rating, comment, title, tags } = req.body;

      const booking = await Booking.findById(bookingId);
      if (!booking || booking.userId.toString() !== req.userId) {
        return res.status(403).json({ success: false, message: 'Unauthorized' });
      }
      if (booking.status !== 'completed') {
        return res.status(400).json({ success: false, message: 'Can only review completed bookings' });
      }
      if (booking.isReviewed) {
        return res.status(409).json({ success: false, message: 'Already reviewed' });
      }

      const review = await Review.create({
        bookingId,
        userId: req.userId,
        workerId: booking.workerId,
        serviceId: booking.serviceId,
        rating,
        title,
        comment,
        tags,
      });

      await Booking.findByIdAndUpdate(bookingId, { reviewId: review._id, isReviewed: true });

      // Update worker aggregate rating
      const worker = await Worker.findById(booking.workerId);
      const newTotal = worker.totalRatings + 1;
      const newRating = ((worker.rating * worker.totalRatings) + rating) / newTotal;
      await Worker.findByIdAndUpdate(booking.workerId, {
        rating: Math.round(newRating * 10) / 10,
        totalRatings: newTotal,
      });

      // Async sentiment analysis via ML service
      if (comment) {
        axios.post(`${process.env.ML_SERVICE_URL}/sentiment`, { text: comment })
          .then(async ({ data }) => {
            await Review.findByIdAndUpdate(review._id, {
              sentiment: { label: data.label, score: data.score, analyzedAt: new Date() },
            });
          })
          .catch(() => {}); // non-blocking
      }

      res.status(201).json({ success: true, data: review });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
);

// GET /api/reviews/worker/:workerId
router.get('/worker/:workerId', async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const [reviews, total] = await Promise.all([
      Review.find({ workerId: req.params.workerId, isFlagged: false })
        .populate('userId', 'name avatar')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit)),
      Review.countDocuments({ workerId: req.params.workerId, isFlagged: false }),
    ]);
    res.json({ success: true, data: reviews, total });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/reviews/service/:serviceId
router.get('/service/:serviceId', async (req, res) => {
  try {
    const reviews = await Review.find({ serviceId: req.params.serviceId })
      .populate('userId', 'name avatar')
      .populate('workerId', 'name avatar')
      .sort({ rating: -1, createdAt: -1 })
      .limit(20);
    res.json({ success: true, data: reviews });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/reviews/:id/flag — admin flag
router.patch('/:id/flag', authenticate, async (req, res) => {
  try {
    if (req.userRole !== 'admin') return res.status(403).json({ success: false, message: 'Admin only' });
    await Review.findByIdAndUpdate(req.params.id, { isFlagged: true, flagReason: req.body.reason });
    res.json({ success: true, message: 'Review flagged' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;


// Update: optimization and refinement