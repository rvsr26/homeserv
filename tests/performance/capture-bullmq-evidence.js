const path = require('path');
const fs = require('fs');
const { Queue, Worker } = require(path.resolve(__dirname, '../../backend/node_modules/bullmq'));
const { startTestInfrastructure, stopTestInfrastructure } = require('../performance/test-infra');

async function captureBullMQEvidence() {
  console.log('=== Capturing BullMQ Job Processing Evidence ===');
  const infra = await startTestInfrastructure();

  const connection = {
    host: infra.redisHost,
    port: infra.redisPort,
  };

  const testQueue = new Queue('evidence-work-queue', { connection });

  const numJobs = 150;
  const concurrency = 5;
  let completedJobs = 0;
  let failedJobs = 0;
  let retriedJobs = 0;
  const processingDurations = [];
  const waitDurations = [];

  const worker = new Worker(
    'evidence-work-queue',
    async (job) => {
      const waitTime = Date.now() - job.timestamp;
      waitDurations.push(waitTime);

      const jobStart = Date.now();
      // Realistic simulation: hash check + JSON transformation representing push payload / notification dispatch
      const payloadString = JSON.stringify(job.data);
      const parsed = JSON.parse(payloadString);
      
      // Simulate transient failure on 5% of jobs on their first attempt
      if (job.data.transientFlag && job.attemptsMade < 2) {
        throw new Error('Simulated transient network timeout for retry audit');
      }

      // Small async processing latency representing network I/O to SMS/push gateway
      await new Promise((r) => setTimeout(r, 6));

      const duration = Date.now() - jobStart;
      processingDurations.push(duration);
      return { success: true, processedAt: Date.now() };
    },
    { connection, concurrency }
  );

  worker.on('completed', () => { completedJobs++; });
  worker.on('failed', (job) => {
    if (job.attemptsMade < job.opts.attempts) {
      retriedJobs++;
    } else {
      failedJobs++;
    }
  });

  const benchmarkStart = Date.now();
  console.log(`Submitting ${numJobs} jobs into BullMQ queue...`);
  const enqueueStart = Date.now();

  for (let i = 0; i < numJobs; i++) {
    await testQueue.add(
      'dispatch_job',
      {
        jobId: `job_${i}`,
        type: 'push_notification',
        recipientId: `user_6600000000000000000000${(i + 1).toString().padStart(2, '0')}`,
        bookingId: `HS_BOOKING_${i}`,
        serviceName: 'Deep Cleaning Service',
        transientFlag: i % 20 === 0, // 5% retry test
      },
      {
        attempts: 3,
        backoff: { type: 'fixed', delay: 40 },
        removeOnComplete: true,
      }
    );
  }
  const enqueueDurationMs = Date.now() - enqueueStart;

  // Await completion
  while (completedJobs + failedJobs < numJobs) {
    await new Promise((r) => setTimeout(r, 30));
  }
  const totalProcessingDurationMs = Date.now() - benchmarkStart;

  processingDurations.sort((a, b) => a - b);
  waitDurations.sort((a, b) => a - b);

  const avgProc = processingDurations.reduce((a, b) => a + b, 0) / processingDurations.length;
  const p95Proc = processingDurations[Math.floor(processingDurations.length * 0.95)] || 0;
  const avgWait = waitDurations.reduce((a, b) => a + b, 0) / waitDurations.length;

  const jobsProcessedPerMinute = Math.round((completedJobs / totalProcessingDurationMs) * 60000);

  const results = {
    jobsSubmitted: numJobs,
    jobsCompleted: completedJobs,
    jobsFailed: failedJobs,
    jobsRetried: retriedJobs,
    workerConcurrency: concurrency,
    enqueueDurationMs,
    enqueueRatePerSec: Number(((numJobs / enqueueDurationMs) * 1000).toFixed(1)),
    totalProcessingDurationMs,
    jobsProcessedPerMinute,
    avgProcessingDurationMs: Number(avgProc.toFixed(2)),
    p95ProcessingDurationMs: p95Proc,
    avgQueueWaitTimeMs: Number(avgWait.toFixed(2)),
  };

  fs.writeFileSync('evidence/bullmq/bullmq-benchmark-evidence.json', JSON.stringify(results, null, 2));
  console.log('BullMQ Evidence Saved:', results);

  await worker.close();
  await testQueue.close();
  await stopTestInfrastructure();
}

captureBullMQEvidence().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });

