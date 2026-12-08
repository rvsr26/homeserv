const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const User = require('../models/User');
const Worker = require('../models/Worker');
const validate = require('../middlewares/validate');
const router = require('express').Router();

// ──────────────────────────────────────────────
// TOKEN HELPERS
// ──────────────────────────────────────────────
const signAccess = (id, role, actorType) =>
  jwt.sign({ id, role, actorType }, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRE || '15m',
  });

const signRefresh = (id, actorType) =>
  jwt.sign({ id, actorType }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d',
  });

const sendTokens = (res, entity, actorType) => {
  const role = actorType === 'worker' ? 'worker' : entity.role;
  const access = signAccess(entity._id, role, actorType);
  const refresh = signRefresh(entity._id, actorType);

  res.cookie('refreshToken', refresh, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return { access, refresh };
};

// ──────────────────────────────────────────────
// CUSTOMER AUTH
// ──────────────────────────────────────────────

// POST /api/auth/user/register
router.post('/user/register',
  [
    body('name').trim().notEmpty().withMessage('Name required'),
    body('phone').isMobilePhone().withMessage('Valid phone required'),
    body('password').isLength({ min: 6 }).withMessage('Password min 6 chars'),
  ],
  validate,
  async (req, res) => {
    try {
      const { name, phone, email, password } = req.body;
      const exists = await User.findOne({ phone });
      if (exists) return res.status(409).json({ success: false, message: 'Phone already registered' });

      const user = await User.create({ name, phone, email, passwordHash: password });
      const { access } = sendTokens(res, user, 'user');
      await User.findByIdAndUpdate(user._id, { refreshToken: signRefresh(user._id, 'user') });

      res.status(201).json({ success: true, accessToken: access, user: user.toSafeObject() });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
);

// POST /api/auth/user/login
router.post('/user/login',
  [
    body('phone').isMobilePhone(),
    body('password').notEmpty(),
  ],
  validate,
  async (req, res) => {
    try {
      const { phone, password } = req.body;
      const user = await User.findOne({ phone });
      if (!user || !(await user.comparePassword(password))) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }
      if (!user.isActive) return res.status(403).json({ success: false, message: 'Account deactivated' });

      const { access } = sendTokens(res, user, 'user');
      const refresh = signRefresh(user._id, 'user');
      await User.findByIdAndUpdate(user._id, { refreshToken: refresh });

      res.json({ success: true, accessToken: access, user: user.toSafeObject() });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
);

// ──────────────────────────────────────────────
// WORKER AUTH
// ──────────────────────────────────────────────

// POST /api/auth/worker/register
router.post('/worker/register',
  [
    body('name').trim().notEmpty(),
    body('phone').isMobilePhone(),
    body('password').isLength({ min: 6 }),
  ],
  validate,
  async (req, res) => {
    try {
      const { name, phone, email, password, skills, experienceYears } = req.body;
      const exists = await Worker.findOne({ phone });
      if (exists) return res.status(409).json({ success: false, message: 'Phone already registered' });

      const worker = await Worker.create({
        name,
        phone,
        email,
        passwordHash: password,
        ...(Array.isArray(skills) && { skills }),
        ...(experienceYears !== undefined && { experienceYears: Number(experienceYears) || 0 }),
      });
      res.status(201).json({
        success: true,
        message: 'Registration submitted. Await admin approval.',
        workerId: worker._id,
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
);

// POST /api/auth/worker/login
router.post('/worker/login',
  [body('phone').isMobilePhone(), body('password').notEmpty()],
  validate,
  async (req, res) => {
    try {
      const { phone, password } = req.body;
      const worker = await Worker.findOne({ phone });
      if (!worker || !(await worker.comparePassword(password))) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }
      if (worker.approvalStatus !== 'approved') {
        return res.status(403).json({ success: false, message: `Account ${worker.approvalStatus}` });
      }

      const { access } = sendTokens(res, worker, 'worker');
      const refresh = signRefresh(worker._id, 'worker');
      await Worker.findByIdAndUpdate(worker._id, { refreshToken: refresh });

      res.json({ success: true, accessToken: access, worker: worker.toSafeObject() });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
);

// ──────────────────────────────────────────────
// REFRESH TOKEN
// ──────────────────────────────────────────────

// POST /api/auth/refresh
router.post('/refresh', async (req, res) => {
  try {
    const token = req.cookies?.refreshToken || req.body.refreshToken;
    if (!token) return res.status(401).json({ success: false, message: 'Refresh token required' });

    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    const Model = decoded.actorType === 'worker' ? Worker : User;
    const entity = await Model.findById(decoded.id);

    if (!entity || entity.refreshToken !== token) {
      return res.status(401).json({ success: false, message: 'Refresh token reuse detected' });
    }

    const role = decoded.actorType === 'worker' ? 'worker' : entity.role;
    const access = signAccess(entity._id, role, decoded.actorType);
    const newRefresh = signRefresh(entity._id, decoded.actorType);
    await Model.findByIdAndUpdate(entity._id, { refreshToken: newRefresh });

    res.cookie('refreshToken', newRefresh, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({ success: true, accessToken: access });
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
  }
});

// POST /api/auth/logout
router.post('/logout', async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
      const Model = decoded.actorType === 'worker' ? Worker : User;
      await Model.findByIdAndUpdate(decoded.id, { refreshToken: null });
    } catch { /* ignore */ }
  }
  res.clearCookie('refreshToken');
  res.json({ success: true, message: 'Logged out' });
});

module.exports = router;
