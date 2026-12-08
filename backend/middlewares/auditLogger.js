const logger = require('../config/logger');

/**
 * Audit logging middleware for administrative actions.
 */
const auditLog = (action, resource) => (req, _res, next) => {
  logger.info(`[Audit] action=${action} resource=${resource} actor=${req.userId || 'anonymous'}`);
  next();
};

module.exports = { auditLog };
