const express = require('express');
const router = express.Router();
const Campaign = require('../models/Campaign');
const { authenticate, requireRole } = require('../middlewares/auth');
const { auditLog } = require('../middlewares/auditLogger');
const { upload } = require('../config/cloudinary');

/**
 * @route   GET /api/campaigns/active
 * @desc    Get currently running campaigns (customer-facing)
 * @access  Public
 */
router.get('/active', async (req, res) => {
  try {
    const now = new Date();
    const { city, category } = req.query;

    const filter = {
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
    };

    if (city) filter.$or = [{ city }, { city: null }];
    if (category) filter.$or = [...(filter.$or || []), { category }, { category: null }];

    const campaigns = await Campaign.find(filter)
      .populate('serviceId', 'name icon slug')
      .sort({ createdAt: -1 })
      .limit(10);

    // Record impressions
    const ids = campaigns.map(c => c._id);
    Campaign.updateMany({ _id: { $in: ids } }, { $inc: { impressions: 1 } }).catch(() => {});

    res.json({ success: true, data: campaigns });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * @route   POST /api/campaigns/:id/click
 * @desc    Track campaign click
 * @access  Public
 */
router.post('/:id/click', async (req, res) => {
  await Campaign.findByIdAndUpdate(req.params.id, { $inc: { clicks: 1 } });
  res.json({ success: true });
});

/**
 * @route   GET /api/campaigns
 * @desc    List all campaigns (Admin)
 * @access  Private/Admin
 */
router.get('/', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { status } = req.query;
    const now = new Date();
    const filter = {};
    if (status === 'active') { filter.isActive = true; filter.startDate = { $lte: now }; filter.endDate = { $gte: now }; }
    if (status === 'upcoming') { filter.startDate = { $gt: now }; }
    if (status === 'expired') { filter.endDate = { $lt: now }; }

    const campaigns = await Campaign.find(filter)
      .populate('serviceId', 'name')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: campaigns });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * @route   POST /api/campaigns
 * @desc    Create campaign (Admin)
 * @access  Private/Admin
 */
router.post('/',
  authenticate, requireRole('admin'),
  auditLog('campaign.create', 'Campaign'),
  upload.single('bannerImage'),
  async (req, res) => {
    try {
      const data = JSON.parse(req.body.data || '{}');
      if (req.file) data.bannerImage = req.file.path;

      const campaign = await Campaign.create(data);
      res.status(201).json({ success: true, data: campaign });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
);

/**
 * @route   PATCH /api/campaigns/:id
 * @desc    Update campaign
 * @access  Private/Admin
 */
router.patch('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const campaign = await Campaign.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ success: true, data: campaign });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
