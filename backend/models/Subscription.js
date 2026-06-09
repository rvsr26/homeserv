const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  planId: { type: String, required: true },
  razorpaySubscriptionId: { type: String, required: true },
  status: { type: String, enum: ['active', 'cancelled', 'expired'], default: 'active' },
  startDate: { type: Date, default: Date.now },
  currentEnd: { type: Date, required: true },
}, { timestamps: true });

subscriptionSchema.index({ userId: 1 });

module.exports = mongoose.model('Subscription', subscriptionSchema);


// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement