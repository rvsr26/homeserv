const { validationResult } = require('express-validator');

/**
 * Validates express-validator results and returns 422 on failure
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array(),
    });
  }
  next();
};

module.exports = validate;


// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement