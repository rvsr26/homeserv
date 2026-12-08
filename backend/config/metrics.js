const logger = require('./logger');

/**
 * Lightweight in-memory Prometheus-compatible counter stub for local runs.
 */
const createCounter = (name) => ({
  count: 0,
  inc(labels) {
    this.count += 1;
    logger.debug?.(`[Metric:${name}] incremented`, labels || {});
  },
});

const metrics = {
  mlServiceErrors: createCounter('ml_service_errors'),
  paymentFailures: createCounter('payment_failures'),
};

module.exports = { metrics };
