const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  bookingNumber: { type: String, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  workerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Worker' },
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
  serviceName: { type: String, required: true },
  pricingTierLabel: { type: String },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'en_route', 'arrived', 'in_progress', 'completed', 'cancelled', 'disputed'],
    default: 'pending',
  },
  statusHistory: [{
    status: String,
    timestamp: { type: Date, default: Date.now },
    note: String,
  }],
  address: {
    line1: { type: String, required: true },
    city: String,
    state: String,
    pincode: String,
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
  },
  scheduledAt: { type: Date, required: true },
  isImmediate: { type: Boolean, default: false },
  problemDescription: { type: String },
  estimatedArrival: { type: Date },
  startedAt: { type: Date },
  completedAt: { type: Date },
  completionOtp: { type: String },
  // Pricing
  baseAmount: { type: Number, required: true },
  dynamicMultiplier: { type: Number, default: 1 },
  discountAmount: { type: Number, default: 0 },
  subscriptionDiscount: { type: Number, default: 0 },
  taxAmount: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true },
  platformFee: { type: Number, default: 0 },
  workerEarning: { type: Number, default: 0 },
  // Payment
  razorpayOrderId: { type: String },
  razorpayPaymentId: { type: String },
  razorpayRefundId: { type: String },
  refundStatus: { type: String, enum: ['none', 'pending', 'processed', 'failed'], default: 'none' },
  refundAmount: { type: Number, default: 0 },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'refunded', 'failed'], default: 'pending' },
  // Cancellation
  cancellationReason: { type: String },
  cancelledBy: { type: String, enum: ['user', 'worker', 'system'] },
  // Review
  isReviewed: { type: Boolean, default: false },
}, { timestamps: true });

bookingSchema.index({ 'address.location': '2dsphere' });
bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ workerId: 1, createdAt: -1 });
bookingSchema.index({ status: 1 });

bookingSchema.pre('save', function (next) {
  if (!this.bookingNumber) {
    this.bookingNumber = 'HS' + Date.now() + Math.random().toString(36).substring(2, 5).toUpperCase();
  }
  next();
});

module.exports = mongoose.model('Booking', bookingSchema);


// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement