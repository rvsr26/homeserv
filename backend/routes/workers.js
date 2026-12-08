const router = require('express').Router();
const Worker = require('../models/Worker');
const { authenticate, requireRole } = require('../middlewares/auth');
const { getUploader } = require('../utils/storageRouter');

// GET /api/workers/nearby — geospatial nearby search
router.get('/nearby', authenticate, async (req, res) => {
  try {
    const { lng, lat, serviceId, radius = 10000 } = req.query; // radius in metres
    if (!lng || !lat) return res.status(400).json({ success: false, message: 'lng and lat required' });

    const workers = await Worker.find({
      location: {
        $nearSphere: {
          $geometry: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
          $maxDistance: parseInt(radius),
        },
      },
      isOnline: true,
      isAvailable: true,
      isActive: true,
      approvalStatus: 'approved',
      ...(serviceId && { skills: serviceId }),
    })
      .limit(20)
      .select('name avatar rating completedJobs location skills avgResponseTime workerScore');

    res.json({ success: true, data: workers, count: workers.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/workers/me — worker profile (self)
router.get('/me', authenticate, requireRole('worker'), async (req, res) => {
  try {
    const worker = await Worker.findById(req.userId)
      .select('-passwordHash -refreshToken')
      .populate('skills', 'name slug icon');
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found' });
    res.json({ success: true, data: worker });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/workers/:id — public worker profile
router.get('/:id', async (req, res) => {
  try {
    const worker = await Worker.findById(req.params.id)
      .select('name avatar bio rating totalRatings completedJobs skills workerScore location');
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found' });
    res.json({ success: true, data: worker });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/workers/me — update worker profile
router.put('/me', authenticate, requireRole('worker'), async (req, res) => {
  try {
    const allowedFields = ['name', 'email', 'avatar', 'skills', 'bankDetails', 'experienceYears', 'address'];
    const updates = {};
    allowedFields.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const updated = await Worker.findByIdAndUpdate(req.userId, updates, { new: true });
    res.json({ success: true, data: updated.toSafeObject() });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/workers/me/availability — toggle online + availability + location
router.patch('/me/availability', authenticate, requireRole('worker'), async (req, res) => {
  try {
    const { isOnline, isAvailable, lng, lat } = req.body;
    const onlineState = typeof isOnline === 'boolean' ? isOnline : Boolean(isAvailable);
    const availableState = typeof isAvailable === 'boolean' ? isAvailable : onlineState;
    const updates = { isOnline: onlineState, isAvailable: availableState, lastSeen: new Date() };
    if (lng !== undefined && lat !== undefined) {
      updates.location = { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] };
    }
    const worker = await Worker.findByIdAndUpdate(req.userId, updates, { new: true });
    res.json({ success: true, data: { isOnline: worker.isOnline, isAvailable: worker.isAvailable } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/workers/me/location — update location in real-time
router.patch('/me/location', authenticate, requireRole('worker'), async (req, res) => {
  try {
    const { lng, lat } = req.body;
    await Worker.findByIdAndUpdate(req.userId, {
      location: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
      lastSeen: new Date(),
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/workers/me/earnings — earnings dashboard
router.get('/me/earnings', authenticate, requireRole('worker'), async (req, res) => {
  try {
    const worker = await Worker.findById(req.userId).select('totalEarnings pendingPayout earningsHistory');
    res.json({ success: true, data: worker });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/workers/me/documents — upload verification documents
router.post('/me/documents', authenticate, requireRole('worker'), getUploader('document', 'document'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    
    const docType = ['aadhaar', 'pan', 'certificate'].includes(req.body.type) ? req.body.type : 'certificate';
    const worker = await Worker.findById(req.userId);
    worker.documents = worker.documents || {};
    worker.documents[docType] = req.file.path || req.file.originalname;

    await worker.save();
    res.json({ success: true, data: worker.documents });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
