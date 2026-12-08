const path = require('path');
const express = require('express');
const http = require('http');
const { runAutocannonLoadTest } = require('./autocannon-runner');
const { startTestInfrastructure, stopTestInfrastructure } = require('./test-infra');

const backendPath = path.resolve(__dirname, '../../backend');
const Service = require(path.join(backendPath, 'models/Service'));
const serviceRoutes = require(path.join(backendPath, 'routes/services'));

async function runApiBenchmarks() {
  console.log('=== Starting Phase 2: Express HTTP API Load Testing (Autocannon) ===');
  const infra = await startTestInfrastructure();
  process.env.REDIS_HOST = infra.redisHost;
  process.env.REDIS_PORT = infra.redisPort;

  // Seed sample services
  const services = [];
  const categories = ['home', 'personal', 'tech'];
  for (let i = 1; i <= 25; i++) {
    services.push({
      name: `Service Clean ${i}`,
      slug: `service-clean-${i}`,
      category: categories[i % categories.length],
      description: `Description of service ${i}`,
      basePrice: 200 + i * 20,
      isActive: true,
      isFeatured: i % 2 === 0,
    });
  }
  await Service.insertMany(services);

  const app = express();
  app.use(express.json());
  app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }));
  app.use('/api/services', serviceRoutes);

  const server = http.createServer(app);
  const PORT = 5099;
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`Express API load test server listening on http://127.0.0.1:${PORT}`);

  const scenarios = [
    { name: 'Health Endpoint (10 VUs)', url: `http://127.0.0.1:${PORT}/health`, connections: 10, duration: 5 },
    { name: 'Health Endpoint (25 VUs)', url: `http://127.0.0.1:${PORT}/health`, connections: 25, duration: 5 },
    { name: 'Health Endpoint (50 VUs)', url: `http://127.0.0.1:${PORT}/health`, connections: 50, duration: 5 },
    { name: 'Services List (10 VUs)', url: `http://127.0.0.1:${PORT}/api/services`, connections: 10, duration: 5 },
    { name: 'Services List (25 VUs)', url: `http://127.0.0.1:${PORT}/api/services`, connections: 25, duration: 5 },
    { name: 'Services List (50 VUs)', url: `http://127.0.0.1:${PORT}/api/services`, connections: 50, duration: 5 },
    { name: 'Services By Category (25 VUs)', url: `http://127.0.0.1:${PORT}/api/services?category=home`, connections: 25, duration: 5 },
  ];

  const results = [];
  for (const s of scenarios) {
    console.log(`Running scenario: ${s.name}...`);
    const res = await runAutocannonLoadTest(s);
    results.push({ scenario: s.name, ...res });
    console.log(`Completed ${s.name}: ${res.requestsPerSecond} req/s, avg latency: ${res.latencyAvgMs}ms, p95: ${res.latencyP95Ms}ms`);
  }

  await new Promise((resolve) => server.close(resolve));
  await stopTestInfrastructure();

  return results;
}

if (require.main === module) {
  runApiBenchmarks()
    .then((r) => {
      console.log('All API Load Tests Completed:', JSON.stringify(r, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { runApiBenchmarks };
