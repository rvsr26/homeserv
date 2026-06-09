const { Queue, QueueEvents } = require('bullmq');
const logger = require('../config/logger');

const connection = {
  host: process.env.REDIS_HOST || 'redis',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD || undefined,
};

const defaultJobOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 2000, // Start at 2s, then 4s, 8s
  },
  removeOnComplete: { count: 100 },  // Keep last 100 completed
  removeOnFail: { count: 500 },       // Keep last 500 failed for debugging
};

// ─── Queue Definitions ────────────────────────────────────────────────────────

const notificationQueue = new Queue('notifications', {
  connection,
  defaultJobOptions,
});

const paymentQueue = new Queue('payments', {
  connection,
  defaultJobOptions: { ...defaultJobOptions, attempts: 5 }, // More retries for financial ops
});

const mlJobQueue = new Queue('ml-jobs', {
  connection,
  defaultJobOptions,
});

const fraudScanQueue = new Queue('fraud-scans', {
  connection,
  defaultJobOptions,
});

const emailQueue = new Queue('emails', {
  connection,
  defaultJobOptions,
});

// ─── Queue Event Logging ──────────────────────────────────────────────────────

const setupQueueEvents = (queue) => {
  const events = new QueueEvents(queue.name, { connection });
  
  events.on('completed', ({ jobId }) => {
    logger.info(`[Queue:${queue.name}] Job ${jobId} completed`);
  });

  events.on('failed', ({ jobId, failedReason }) => {
    logger.error(`[Queue:${queue.name}] Job ${jobId} failed: ${failedReason}`);
  });

  events.on('stalled', ({ jobId }) => {
    logger.warn(`[Queue:${queue.name}] Job ${jobId} stalled — will retry`);
  });
};

[notificationQueue, paymentQueue, mlJobQueue, fraudScanQueue, emailQueue].forEach(setupQueueEvents);

// ─── Job Enqueuer Helpers ─────────────────────────────────────────────────────

const enqueue = {
  /** Send push notification + DB write */
  notification: (data) => notificationQueue.add('send-notification', data, {
    priority: data.urgent ? 1 : 10,
  }),

  /** Send email (booking confirmation, receipts) */
  email: (data) => emailQueue.add('send-email', data),

  /** Reconcile a Razorpay payment */
  reconcilePayment: (data) => paymentQueue.add('reconcile-payment', data, {
    delay: 5000, // 5s delay to let Razorpay settle
  }),

  /** Run Razorpay refund */
  processRefund: (data) => paymentQueue.add('process-refund', data),

  /** Run ML maintenance prediction for a user/service pair */
  maintenanceCheck: (data) => mlJobQueue.add('maintenance-prediction', data, {
    delay: Math.random() * 60000, // Stagger by up to 1 min to avoid ML service overload
  }),

  /** Run ML demand forecast for pricing update */
  demandForecast: (data) => mlJobQueue.add('demand-forecast', data),

  /** Fraud detection scan for a new user */
  fraudScan: (data) => fraudScanQueue.add('fraud-scan', data),
};

module.exports = {
  notificationQueue,
  paymentQueue,
  mlJobQueue,
  fraudScanQueue,
  emailQueue,
  enqueue,
  connection, // Export for workers to re-use
};


// Update: optimization and refinement