const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true },
  category: { type: String, required: true },
  description: { type: String },
  icon: { type: String },
  image: { type: String },
  isActive: { type: Boolean, default: true },
  isFeatured: { type: Boolean, default: false },
  pricingTiers: [{
    label: { type: String, required: true },
    description: String,
    basePrice: { type: Number, required: true },
  }],
  basePrice: { type: Number, required: true },
  taxRate: { type: Number, default: 0.18 },
  platformFeeRate: { type: Number, default: 0.15 },
  estimatedDuration: { type: Number, default: 60 }, // minutes
  tags: [String],
  avgRating: { type: Number, default: 0 },
  totalBookings: { type: Number, default: 0 },
}, { timestamps: true });

serviceSchema.index({ slug: 1 });
serviceSchema.index({ category: 1, isActive: 1 });

module.exports = mongoose.model('Service', serviceSchema);


// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement