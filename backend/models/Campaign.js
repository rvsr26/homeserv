const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String },
  type: { type: String, enum: ['push', 'email', 'sms', 'in-app'], default: 'push' },
  targetAudience: {
    role: { type: String, enum: ['all', 'customer', 'worker'], default: 'all' },
    city: String,
    inactiveDays: Number
  },
  content: {
    title: { type: String, required: true },
    body: { type: String, required: true },
    imageUrl: String,
    actionUrl: String
  },
  status: { type: String, enum: ['draft', 'scheduled', 'running', 'completed', 'cancelled'], default: 'draft' },
  scheduledAt: { type: Date },
  metrics: {
    sent: { type: Number, default: 0 },
    opened: { type: Number, default: 0 },
    clicked: { type: Number, default: 0 },
    failed: { type: Number, default: 0 }
  }
}, { timestamps: true });

module.exports = mongoose.model('Campaign', campaignSchema);


// Update: optimization and refinement

// Update: optimization and refinement