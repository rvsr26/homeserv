const router = require('express').Router();
const Service = require('../models/Service');
const { authenticate, requireRole } = require('../middlewares/auth');
const { body } = require('express-validator');
const validate = require('../middlewares/validate');
const { searchServices, suggest, indexService, removeService } = require('../config/elasticsearch');
const { cacheMiddleware, invalidateCache } = require('../config/cache');

// GET /api/services/search — Elasticsearch with MongoDB regex fallback
router.get('/search', async (req, res) => {
  try {
    const { q = '', category, page = 1, limit = 20 } = req.query;
    const from = (parseInt(page) - 1) * parseInt(limit);
    const result = await searchServices(q, { category }, { from, size: parseInt(limit) });
    if (result?.results?.length > 0) {
      return res.json({ success: true, ...result, page: parseInt(page) });
    }
    const filter = { isActive: true };
    if (category) filter.category = category;
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { description: regex }, { tags: regex }];
    }
    const [services, total] = await Promise.all([
      Service.find(filter).skip(from).limit(parseInt(limit)),
      Service.countDocuments(filter),
    ]);
    res.json({ success: true, total, results: services, page: parseInt(page), fallback: true });
  } catch (err) {
    const filter = { isActive: true };
    if (req.query.category) filter.category = req.query.category;
    const services = await Service.find(filter).limit(20);
    res.json({ success: true, total: services.length, results: services, fallback: true });
  }
});

// GET /api/services/autocomplete — typeahead suggestions
router.get('/autocomplete', async (req, res) => {
  try {
    const { q = '' } = req.query;
    if (q.length < 2) return res.json({ success: true, data: [] });
    const suggestions = await suggest(q);
    res.json({ success: true, data: suggestions });
  } catch (err) {
    res.json({ success: true, data: [] }); // Silent fallback
  }
});

// GET /api/services — list all active services (MongoDB + Redis Cache)
router.get('/', cacheMiddleware(120), async (req, res) => {
  try {
    const { category, featured } = req.query;
    const filter = { isActive: true };
    if (category) filter.category = category;
    if (featured) filter.isFeatured = true;

    const services = await Service.find(filter).sort({ sortOrder: 1, name: 1 });
    res.json({ success: true, data: services });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/services/:slug — single service
router.get('/:slug', cacheMiddleware(120), async (req, res) => {
  try {
    const service = await Service.findOne({ slug: req.params.slug, isActive: true });
    if (!service) return res.status(404).json({ success: false, message: 'Service not found' });
    res.json({ success: true, data: service });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/services — admin create service
router.post('/',
  authenticate, requireRole('admin'),
  [
    body('name').trim().notEmpty(),
    body('slug').trim().notEmpty(),
    body('category').isIn(['home', 'personal', 'education', 'logistics', 'tech', 'emergency']),
    body('description').notEmpty(),
    body('basePrice').isInt({ min: 0 }),
  ],
  validate,
  async (req, res) => {
    try {
      const service = await Service.create(req.body);
      await invalidateCache('/api/services');
      // Index in Elasticsearch (non-blocking)
      indexService(service).catch(console.error);
      res.status(201).json({ success: true, data: service });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
);

// PUT /api/services/:id — admin update
router.put('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const service = await Service.findByIdAndUpdate(req.params.id, req.body, { new: true });
    await invalidateCache('/api/services');
    if (service) indexService(service).catch(console.error);
    res.json({ success: true, data: service });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/services/:id — admin soft delete
router.delete('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    await Service.findByIdAndUpdate(req.params.id, { isActive: false });
    await invalidateCache('/api/services');
    removeService(req.params.id).catch(console.error);
    res.json({ success: true, message: 'Service deactivated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
