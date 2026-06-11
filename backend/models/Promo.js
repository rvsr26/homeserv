const mongoose = require('mongoose');

const promoSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true },
  description: { type: String },
  discountType: { type: String, enum: ['percentage', 'fixed'], required: true },
  discountValue: { type: Number, required: true },
  maxDiscount: { type: Number },
  minOrderValue: { type: Number, default: 0 },
  startDate: { type: Date, default: Date.now },
  expiryDate: { type: Date },
  maxUses: { type: Number, default: Infinity },
  usesCount: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  
  // Optional target filters
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
  category: { type: String },
  city: { type: String }
}, { timestamps: true });

promoSchema.index({ code: 1, isActive: 1 });

module.exports = mongoose.model('Promo', promoSchema);


// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement