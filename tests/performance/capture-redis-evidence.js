const path = require('path');
const fs = require('fs');
const { startTestInfrastructure, stopTestInfrastructure } = require('../performance/test-infra');

const backendPath = path.resolve(__dirname, '../../backend');
const Service = require(path.join(backendPath, 'models/Service'));

async function captureRedisEvidence() {
  console.log('=== Capturing Redis Benchmark Evidence ===');
  const infra = await startTestInfrastructure();
  const redis = infra.redisClient;

  // Seed sample service data in MongoDB
  const sampleServices = Array.from({ length: 25 }, (_, i) => ({
    name: `Service Clean ${i}`,
    slug: `service-clean-${i}`,
    category: 'home',
    description: `Service clean description ${i}`,
    basePrice: 200 + i * 20,
    isActive: true,
  }));
  await Service.insertMany(sampleServices);

  const iterations = 100;
  const testKey = 'cache:test:service-catalog';

  // 1. Direct MongoDB read + serialize
  const mongoReadLatencies = [];
  for (let i = 0; i < iterations; i++) {
    const t0 = process.hrtime.bigint();
    const docs = await Service.find({ isActive: true, category: 'home' }).lean();
    JSON.stringify(docs);
    const t1 = process.hrtime.bigint();
    mongoReadLatencies.push(Number(t1 - t0) / 1e6);
  }

  // Pre-seed serialized payload
  const rawPayload = JSON.stringify(await Service.find({ isActive: true, category: 'home' }).lean());

  // 2. Redis SET with TTL
  const redisSetLatencies = [];
  for (let i = 0; i < iterations; i++) {
    const t0 = process.hrtime.bigint();
    await redis.set(testKey, rawPayload, 'EX', 120);
    const t1 = process.hrtime.bigint();
    redisSetLatencies.push(Number(t1 - t0) / 1e6);
  }

  // 3. Redis GET (Cache Hit)
  const redisGetLatencies = [];
  let hits = 0;
  for (let i = 0; i < iterations; i++) {
    const t0 = process.hrtime.bigint();
    const val = await redis.get(testKey);
    if (val) {
      hits++;
      JSON.parse(val);
    }
    const t1 = process.hrtime.bigint();
    redisGetLatencies.push(Number(t1 - t0) / 1e6);
  }

  // 4. Redis Cache Miss
  const missLatencies = [];
  for (let i = 0; i < iterations; i++) {
    const t0 = process.hrtime.bigint();
    const val = await redis.get(`cache:non-existent:${i}`);
    if (!val) {
      // Simulate fallback query
      const docs = await Service.find({ isActive: true, category: 'home' }).lean();
      JSON.stringify(docs);
    }
    const t1 = process.hrtime.bigint();
    missLatencies.push(Number(t1 - t0) / 1e6);
  }

  // 5. Invalidation
  const t0Inv = process.hrtime.bigint();
  await redis.del(testKey);
  const t1Inv = process.hrtime.bigint();
  const invalidationLatencyMs = Number(t1Inv - t0Inv) / 1e6;

  // 6. Memory usage
  const infoMem = await redis.info('memory');
  const usedMemoryMatch = infoMem.match(/used_memory_human:(.*)/);
  const usedMemory = usedMemoryMatch ? usedMemoryMatch[1].trim() : 'N/A';

  const stats = (arr) => {
    arr.sort((a, b) => a - b);
    const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
    return {
      avg: Number(avg.toFixed(3)),
      p50: Number(arr[Math.floor(arr.length * 0.5)].toFixed(3)),
      p95: Number(arr[Math.floor(arr.length * 0.95)].toFixed(3)),
      p99: Number(arr[Math.floor(arr.length * 0.99)].toFixed(3)),
    };
  };

  const results = {
    iterations,
    datasetRecords: sampleServices.length,
    mongoReadLatencyMs: stats(mongoReadLatencies),
    redisSetLatencyMs: stats(redisSetLatencies),
    redisGetHitLatencyMs: stats(redisGetLatencies),
    redisCacheMissFallbackLatencyMs: stats(missLatencies),
    cacheHitRatio: `${((hits / iterations) * 100).toFixed(1)}%`,
    invalidationLatencyMs: Number(invalidationLatencyMs.toFixed(3)),
    redisMemoryConsumption: usedMemory,
    speedupFactor: Number((stats(mongoReadLatencies).avg / stats(redisGetLatencies).avg).toFixed(2)),
  };

  fs.writeFileSync('evidence/redis/redis-microbenchmark-evidence.json', JSON.stringify(results, null, 2));
  console.log('Redis Evidence Saved:', results);

  await stopTestInfrastructure();
}

captureRedisEvidence().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });

