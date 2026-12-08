const path = require('path');
const fs = require('fs');
const express = require('express');
const http = require('http');
const autocannon = require(path.resolve(__dirname, '../../backend/node_modules/autocannon'));
const { startTestInfrastructure, stopTestInfrastructure } = require('../performance/test-infra');

const backendPath = path.resolve(__dirname, '../../backend');
const Service = require(path.join(backendPath, 'models/Service'));
const { cacheMiddleware } = require(path.join(backendPath, 'config/cache'));

async function captureApiEvidence() {
  console.log('=== Capturing API Load Test Raw Evidence ===');
  const infra = await startTestInfrastructure();
  process.env.REDIS_HOST = infra.redisHost;
  process.env.REDIS_PORT = infra.redisPort;

  // Seed sample services
  const sampleServices = Array.from({ length: 25 }, (_, i) => ({
    name: `Service Clean ${i}`,
    slug: `service-clean-${i}`,
    category: ['home', 'personal', 'tech'][i % 3],
    description: `Service clean description ${i}`,
    basePrice: 200 + i * 20,
    isActive: true,
    isFeatured: i % 2 === 0,
  }));
  await Service.insertMany(sampleServices);

  // Setup Express App
  const app = express();
  app.use(express.json());
  app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }));

  // Uncached endpoint router (Direct Mongo Query)
  app.get('/api/baseline/services', async (req, res) => {
    try {
      const { category } = req.query;
      const filter = { isActive: true };
      if (category) filter.category = category;
      const services = await Service.find(filter).sort({ sortOrder: 1, name: 1 });
      res.json({ success: true, data: services });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // Optimized cached endpoint router (Redis + Mongo)
  app.get('/api/optimized/services', cacheMiddleware(120), async (req, res) => {
    try {
      const { category } = req.query;
      const filter = { isActive: true };
      if (category) filter.category = category;
      const services = await Service.find(filter).sort({ sortOrder: 1, name: 1 });
      res.json({ success: true, data: services });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  const server = http.createServer(app);
  const PORT = 5096;
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  console.log(`API Load Test Server listening on http://127.0.0.1:${PORT}`);

  const runTest = (url, connections, duration) => new Promise((resolve, reject) => {
    autocannon({ url, connections, duration, pipelining: 1 }, (err, result) => {
      if (err) return reject(err);
      resolve({
        url,
        connections,
        durationSeconds: duration,
        requestsTotal: result.requests.total,
        requestsPerSecond: result.requests.average,
        throughputBytesPerSec: result.throughput.average,
        latencyAvgMs: result.latency.average,
        latencyP50Ms: result.latency.p50,
        latencyP90Ms: result.latency.p90,
        latencyP95Ms: result.latency.p95,
        latencyP99Ms: result.latency.p99,
        errors: result.errors,
        timeouts: result.timeouts,
        non2xx: result.non2xx,
      });
    });
  });

  // Warmup cached endpoint
  const httpReq = require('http');
  await new Promise(r => httpReq.get(`http://127.0.0.1:${PORT}/api/optimized/services`, r));

  const testMatrix = [
    { label: 'baseline_10vu', url: `http://127.0.0.1:${PORT}/api/baseline/services`, conn: 10, dur: 5 },
    { label: 'baseline_25vu', url: `http://127.0.0.1:${PORT}/api/baseline/services`, conn: 25, dur: 5 },
    { label: 'baseline_50vu', url: `http://127.0.0.1:${PORT}/api/baseline/services`, conn: 50, dur: 5 },
    { label: 'optimized_10vu', url: `http://127.0.0.1:${PORT}/api/optimized/services`, conn: 10, dur: 5 },
    { label: 'optimized_25vu', url: `http://127.0.0.1:${PORT}/api/optimized/services`, conn: 25, dur: 5 },
    { label: 'optimized_50vu', url: `http://127.0.0.1:${PORT}/api/optimized/services`, conn: 50, dur: 5 },
  ];

  const evidence = {};
  for (const t of testMatrix) {
    console.log(`Executing ${t.label} (connections: ${t.conn}, duration: ${t.dur}s)...`);
    const res = await runTest(t.url, t.conn, t.dur);
    evidence[t.label] = res;
    fs.writeFileSync(`evidence/api/${t.label}-raw.json`, JSON.stringify(res, null, 2));
    console.log(`Results for ${t.label}: ${res.requestsPerSecond} req/s, avg latency: ${res.latencyAvgMs}ms, p95: ${res.latencyP95Ms}ms`);
  }

  fs.writeFileSync('evidence/api/api-benchmark-summary.json', JSON.stringify(evidence, null, 2));
  console.log('All API Evidence Captured and Saved.');

  await new Promise((r) => server.close(r));
  await stopTestInfrastructure();
}

captureApiEvidence().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });

