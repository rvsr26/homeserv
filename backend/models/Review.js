const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  workerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Worker', required: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String },
  isApproved: { type: Boolean, default: true }
}, { timestamps: true });

reviewSchema.index({ workerId: 1 });
reviewSchema.index({ serviceId: 1 });

// Middleware to update Worker and Service average ratings after saving a review
reviewSchema.post('save', async function (doc, next) {
  try {
    const Worker = mongoose.model('Worker');
    const Service = mongoose.model('Service');

    const workerStats = await this.model('Review').aggregate([
      { $match: { workerId: doc.workerId, isApproved: true } },
      { $group: { _id: '$workerId', avgRating: { $avg: '$rating' }, totalRatings: { $sum: 1 } } }
    ]);

    if (workerStats.length > 0) {
      await Worker.findByIdAndUpdate(doc.workerId, {
        rating: Math.round(workerStats[0].avgRating * 10) / 10,
        totalRatings: workerStats[0].totalRatings
      });
    }

    const serviceStats = await this.model('Review').aggregate([
      { $match: { serviceId: doc.serviceId, isApproved: true } },
      { $group: { _id: '$serviceId', avgRating: { $avg: '$rating' } } }
    ]);

    if (serviceStats.length > 0) {
      await Service.findByIdAndUpdate(doc.serviceId, {
        avgRating: Math.round(serviceStats[0].avgRating * 10) / 10
      });
    }
  } catch (err) {
    console.error('Error updating average ratings:', err);
  }
  next();
});

module.exports = mongoose.model('Review', reviewSchema);


// Update: optimization and refinement

// Update: optimization and refinement