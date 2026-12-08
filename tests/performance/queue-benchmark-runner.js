const path = require('path');
const { Queue, Worker } = require(path.resolve(__dirname, '../../backend/node_modules/bullmq'));
const { startTestInfrastructure, stopTestInfrastructure } = require('./test-infra');

async function runQueueBenchmark({ numJobs = 100, concurrency = 5 } = {}) {
  console.log(`=== Starting Phase 5: BullMQ Queue Benchmark (${numJobs} jobs, concurrency: ${concurrency}) ===`);
  const infra = await startTestInfrastructure();

  const connection = {
    host: infra.redisHost,
    port: infra.redisPort,
  };

  const testQueue = new Queue('perf-benchmark-queue', { connection });

  let completedJobs = 0;
  let failedJobs = 0;
  let retriedJobs = 0;
  const processingDurations = [];

  const startBenchmarkTime = Date.now();

  const worker = new Worker(
    'perf-benchmark-queue',
    async (job) => {
      const jobStart = Date.now();
      // Simulate real job payload work (e.g. notification dispatch or payment reconciliation math)
      if (job.data.shouldFail && job.attemptsMade < 2) {
        throw new Error('Simulated transient failure for retry test');
      }
      // Small simulated processing latency (5ms)
      await new Promise((r) => setTimeout(r, 5));
      const duration = Date.now() - jobStart;
      processingDurations.push(duration);
      return { success: true, processedAt: Date.now() };
    },
    { connection, concurrency }
  );

  worker.on('completed', () => {
    completedJobs++;
  });

  worker.on('failed', (job) => {
    if (job.attemptsMade < job.opts.attempts) {
      retriedJobs++;
    } else {
      failedJobs++;
    }
  });

  // Submit jobs
  console.log(`Submitting ${numJobs} jobs into BullMQ...`);
  const submitStart = Date.now();
  for (let i = 0; i < numJobs; i++) {
    await testQueue.add(
      'task',
      {
        index: i,
        recipient: `user_${i}`,
        shouldFail: i % 20 === 0, // 5% retry test
      },
      {
        attempts: 3,
        backoff: { type: 'fixed', delay: 50 },
        removeOnComplete: true,
      }
    );
  }
  const submitDuration = Date.now() - submitStart;
  console.log(`Enqueued ${numJobs} jobs in ${submitDuration}ms (${((numJobs / submitDuration) * 1000).toFixed(1)} enqueues/sec)`);

  // Wait for all jobs to complete or fail
  while (completedJobs + failedJobs < numJobs) {
    await new Promise((r) => setTimeout(r, 50));
  }

  const totalTime = Date.now() - startBenchmarkTime;
  const jobsPerMinute = ((completedJobs / totalTime) * 60000).toFixed(0);

  processingDurations.sort((a, b) => a - b);
  const avgProcessingTime = (processingDurations.reduce((a, b) => a + b, 0) / processingDurations.length).toFixed(2);
  const p95ProcessingTime = processingDurations[Math.floor(processingDurations.length * 0.95)] || 0;

  const results = {
    jobsSubmitted: numJobs,
    jobsCompleted: completedJobs,
    jobsFailed: failedJobs,
    jobsRetried: retriedJobs,
    workerConcurrency: concurrency,
    totalProcessingTimeMs: totalTime,
    jobsProcessedPerMinute: jobsPerMinute,
    avgProcessingTimeMs: avgProcessingTime,
    p95ProcessingTimeMs: p95ProcessingTime,
  };

  console.log('BullMQ Benchmark Results:', results);

  await worker.close();
  await testQueue.close();
  await stopTestInfrastructure();

  return results;
}

if (require.main === module) {
  runQueueBenchmark().then(() => process.exit(0)).catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { runQueueBenchmark };

