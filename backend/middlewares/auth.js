const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Worker = require('../models/Worker');

/**
 * Authenticate middleware — verifies Bearer JWT
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);

    req.userId = decoded.id;
    req.userRole = decoded.role;
    req.actorType = decoded.actorType;

    // Attach full entity
    if (decoded.actorType === 'worker') {
      req.user = await Worker.findById(decoded.id).select('-passwordHash -refreshToken');
    } else {
      req.user = await User.findById(decoded.id).select('-passwordHash -refreshToken');
    }

    if (!req.user) return res.status(401).json({ success: false, message: 'User not found' });
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

/**
 * Role guard middleware — call after authenticate
 * @param {...string} roles
 */
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.userRole) && !roles.includes(req.actorType)) {
    return res.status(403).json({ success: false, message: 'Insufficient permissions' });
  }
  next();
};

module.exports = {
  authenticate,
  requireRole,
  protect: authenticate,
  restrictTo: requireRole,
};
