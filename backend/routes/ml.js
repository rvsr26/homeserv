const router = require('express').Router();
const axios = require('axios');
const { authenticate } = require('../middlewares/auth');

const ML_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// POST /api/ml/diagnose — NLP problem-to-service matching
router.post('/diagnose', authenticate, async (req, res) => {
  try {
    const { problem } = req.body;
    const { data } = await axios.post(`${ML_URL}/diagnose`, { text: problem }, { timeout: 10000 });
    res.json({ success: true, data });
  } catch {
    res.status(503).json({ success: false, message: 'ML service unavailable', fallback: true });
  }
});

// GET /api/ml/recommendations — provider recommendations
router.get('/recommendations', authenticate, async (req, res) => {
  try {
    const { serviceId, lng, lat } = req.query;
    const { data } = await axios.get(`${ML_URL}/recommend`, {
      params: { userId: req.userId, serviceId, lng, lat },
      timeout: 10000,
    });
    res.json({ success: true, data });
  } catch {
    res.status(503).json({ success: false, message: 'ML service unavailable' });
  }
});

// GET /api/ml/demand-forecast — demand prediction
router.get('/demand-forecast', authenticate, async (req, res) => {
  try {
    const { serviceId, days = 7 } = req.query;
    const { data } = await axios.get(`${ML_URL}/demand`, { params: { serviceId, days }, timeout: 15000 });
    res.json({ success: true, data });
  } catch {
    res.status(503).json({ success: false, message: 'ML service unavailable' });
  }
});

// GET /api/ml/dynamic-price — dynamic pricing
router.get('/dynamic-price', authenticate, async (req, res) => {
  try {
    const { serviceId, lng, lat } = req.query;
    const { data } = await axios.get(`${ML_URL}/pricing`, { params: { serviceId, lng, lat }, timeout: 8000 });
    res.json({ success: true, data });
  } catch {
    res.status(503).json({ success: false, data: { multiplier: 1.0 } }); // fallback
  }
});

module.exports = router;


// Update: optimization and refinement

// Update: optimization and refinement