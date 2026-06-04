const mongoose = require('mongoose');

const referralSchema = new mongoose.Schema({
  referrerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  referredId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['pending', 'completed'], default: 'pending' },
  rewardAmount: { type: Number, required: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' }
}, { timestamps: true });

referralSchema.index({ referrerId: 1 });
referralSchema.index({ referredId: 1, status: 1 });

module.exports = mongoose.model('Referral', referralSchema);


// Update: optimization and refinement

// Update: optimization and refinement