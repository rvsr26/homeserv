const { Worker } = require('bullmq');
const axios = require('axios');
const { connection, enqueue } = require('../index');
const User = require('../../models/User');
const { metrics } = require('../../config/metrics');
const logger = require('../../config/logger');

const ML_URL = process.env.ML_SERVICE_URL || 'http://ml:8000';

const mlWorker = new Worker('ml-jobs', async (job) => {
  const { name } = job;

  if (name === 'maintenance-prediction') {
    return await runMaintenancePrediction(job);
  }

  if (name === 'demand-forecast') {
    return await runDemandForecast(job);
  }

  throw new Error(`Unknown ML job type: ${name}`);
}, {
  connection,
  concurrency: 5,
  limiter: {
    max: 20,          // Max 20 jobs
    duration: 1000,   // Per second — respect ML service capacity
  },
});

async function runMaintenancePrediction(job) {
  const { userId, serviceSlug, lastServiceDate, serviceName } = job.data;
  
  try {
    const { data } = await axios.post(`${ML_URL}/predict-maintenance`, {
      serviceSlug,
      lastServiceDate,
    }, { timeout: 10000 });

    if (data.is_due_soon) {
      await enqueue.notification({
        recipientId: userId,
        recipientType: 'user',
        title: '🛠️ Time for a Maintenance Check!',
        body: `Your ${serviceName} service is due in ${Math.max(0, data.days_until_due)} days. Book now!`,
        type: 'system',
        data: { serviceSlug, dueIn: data.days_until_due },
      });
      logger.info(`[MLWorker] Maintenance reminder sent to user ${userId} for ${serviceSlug}`);
    }

    return data;
  } catch (err) {
    metrics.mlServiceErrors.inc({ endpoint: 'predict-maintenance' });
    throw err;
  }
}

async function runDemandForecast(job) {
  const { serviceId } = job.data;
  
  try {
    const { data } = await axios.get(`${ML_URL}/demand`, {
      params: { serviceId, days: 7 },
      timeout: 15000,
    });
    
    logger.info(`[MLWorker] Demand forecast completed for service ${serviceId}`);
    return data;
  } catch (err) {
    metrics.mlServiceErrors.inc({ endpoint: 'demand' });
    throw err;
  }
}

mlWorker.on('failed', (job, err) => {
  logger.error(`[MLWorker] Job ${job?.id} (${job?.name}) failed: ${err.message}`);
});

module.exports = mlWorker;


// Update: optimization and refinement