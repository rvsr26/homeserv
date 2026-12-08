const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const workerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, unique: true },
  email: { type: String, sparse: true, lowercase: true },
  passwordHash: { type: String },
  avatar: { type: String },
  role: { type: String, default: 'worker' },
  approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected', 'suspended'], default: 'pending' },
  rejectionReason: { type: String },
  isActive: { type: Boolean, default: true },
  isOnline: { type: Boolean, default: false },
  isAvailable: { type: Boolean, default: false },
  experienceYears: { type: Number, default: 0 },
  avgResponseTime: { type: Number, default: 5 },
  workerScore: { type: Number, default: 0 },
  verificationBadges: [{ type: String }],
  lastSeen: { type: Date },
  fcmToken: { type: String },
  refreshToken: { type: String },
  googleId: { type: String, sparse: true },
  skills: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Service' }],
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] },
  },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  totalRatings: { type: Number, default: 0 },
  completedJobs: { type: Number, default: 0 },
  cancelledJobs: { type: Number, default: 0 },
  totalEarnings: { type: Number, default: 0 },
  pendingPayout: { type: Number, default: 0 },
  currentBookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
  documents: {
    aadhaar: String,
    pan: String,
    certificate: String,
  },
  bankDetails: {
    accountNumber: String,
    ifsc: String,
    accountName: String,
  },
  address: {
    line1: String,
    city: String,
    state: String,
    pincode: String,
  },
}, { timestamps: true });

workerSchema.index({ location: '2dsphere', isAvailable: 1, approvalStatus: 1, isActive: 1 });

workerSchema.pre('save', async function (next) {
  if (this.isModified('passwordHash') && this.passwordHash) {
    this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
  }
  next();
});

workerSchema.methods.comparePassword = function (password) {
  return bcrypt.compare(password, this.passwordHash);
};

workerSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.refreshToken;
  return obj;
};

module.exports = mongoose.model('Worker', workerSchema);
