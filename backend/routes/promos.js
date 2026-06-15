const express = require('express');
const router = express.Router();
const Promo = require('../models/Promo');
const { protect, restrictTo } = require('../middlewares/auth');

/**
 * @route   POST /api/promos
 * @desc    Create promo code (Admin)
 * @access  Private/Admin
 */
router.post('/', protect, restrictTo('admin'), async (req, res) => {
  try {
    const promo = await Promo.create(req.body);
    res.status(201).json({ success: true, data: promo });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * @route   POST /api/promos/apply
 * @desc    Apply promo to booking
 * @access  Private
 */
router.post('/apply', protect, async (req, res) => {
  const { code, serviceId, amount, city, category } = req.body;
  
  try {
    const promo = await Promo.findOne({ code, isActive: true });
    if (!promo) {
      return res.status(404).json({ success: false, message: 'Invalid or expired promo code' });
    }

    // Checks
    if (promo.expiryDate && promo.expiryDate < new Date()) {
      return res.status(400).json({ success: false, message: 'Promo code expired' });
    }
    if (promo.usesCount >= promo.maxUses) {
      return res.status(400).json({ success: false, message: 'Promo limit reached' });
    }
    if (promo.serviceId && promo.serviceId.toString() !== serviceId) {
      return res.status(400).json({ success: false, message: 'Not valid for this service' });
    }
    if (promo.category && promo.category !== category) {
      return res.status(400).json({ success: false, message: `Only valid for ${promo.category} services` });
    }
    if (promo.city && promo.city !== city) {
      return res.status(400).json({ success: false, message: `Only valid in ${promo.city}` });
    }
    if (promo.minOrderValue && amount < promo.minOrderValue) {
      return res.status(400).json({ success: false, message: `Minimum order value ₹${promo.minOrderValue / 100} required` });
    }

    // Calculation
    let discount = 0;
    if (promo.discountType === 'percentage') {
      discount = Math.floor(amount * (promo.discountValue / 100));
      if (promo.maxDiscount) discount = Math.min(discount, promo.maxDiscount);
    } else {
      discount = promo.discountValue;
    }

    res.json({
      success: true,
      data: {
        code: promo.code,
        discount,
        description: promo.description
      }
    });

  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;


// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement