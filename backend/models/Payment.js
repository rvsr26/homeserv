const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'INR' },
  status: { type: String, enum: ['pending', 'paid', 'captured', 'failed', 'refunded'], default: 'pending' },
  razorpayOrderId: { type: String, required: true },
  razorpayPaymentId: { type: String },
  razorpaySignature: { type: String },
  platformFee: { type: Number, default: 0 },
  workerEarning: { type: Number, default: 0 },
  receipt: { type: String },
  refund: {
    razorpayRefundId: String,
    amount: Number,
    reason: String,
    processedAt: Date,
  },
  failureReason: { type: String },
}, { timestamps: true });

paymentSchema.index({ bookingId: 1 });
paymentSchema.index({ razorpayOrderId: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
