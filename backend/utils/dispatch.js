const Worker = require('../models/Worker');

/**
 * Worker Ranking Algorithm
 * Score = 0.35 * rating_norm + 0.25 * completion_rate + 0.20 * response_rate + 0.20 * punctuality
 */
const computeWorkerScore = (worker) => {
  const ratingNorm = (worker.rating || 0) / 5;
  const total = (worker.completedJobs || 0) + (worker.cancelledJobs || 0);
  const completionRate = total > 0 ? worker.completedJobs / total : 1;
  const responseRate = (worker.responseRate || 100) / 100;
  const punctuality = (worker.punctualityScore || 100) / 100;

  return (
    0.35 * ratingNorm +
    0.25 * completionRate +
    0.20 * responseRate +
    0.20 * punctuality
  );
};

/**
 * Find and rank the best available worker near a location
 */
const dispatchWorker = async (serviceId, lng, lat, radiusMetres = 8000) => {
  const candidates = await Worker.find({
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
        $maxDistance: radiusMetres,
      },
    },
    isOnline: true,
    isAvailable: true,
    isActive: true,
    approvalStatus: 'approved',
    'skills.serviceId': serviceId,
  }).limit(10);

  if (!candidates.length) return null;

  // Score each candidate
  const ranked = candidates
    .map(w => ({ worker: w, score: computeWorkerScore(w) + (w.workerScore || 0) }))
    .sort((a, b) => b.score - a.score);

  return ranked[0].worker;
};

/**
 * Recompute and persist worker scores (run via cron)
 */
const recomputeAllWorkerScores = async () => {
  const workers = await Worker.find({ isActive: true });
  const bulkOps = workers.map(w => ({
    updateOne: {
      filter: { _id: w._id },
      update: { $set: { workerScore: computeWorkerScore(w) } },
    },
  }));
  if (bulkOps.length) await Worker.bulkWrite(bulkOps);
};

module.exports = { dispatchWorker, computeWorkerScore, recomputeAllWorkerScores };


// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement