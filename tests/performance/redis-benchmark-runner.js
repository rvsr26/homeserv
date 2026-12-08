const path = require('path');
const { startTestInfrastructure, stopTestInfrastructure } = require('./test-infra');

async function runRedisBenchmark() {
  console.log('=== Starting Phase 4: Redis Caching Benchmark ===');
  const infra = await startTestInfrastructure();
  const redis = infra.redisClient;

  const testKey = 'cache:services:all';
  const rawData = JSON.stringify({
    success: true,
    data: Array.from({ length: 20 }, (_, i) => ({
      _id: `service_${i}`,
      name: `Home Deep Cleaning ${i}`,
      category: 'home',
      basePrice: 499 + i * 50,
      pricingTiers: [{ label: 'Standard', basePrice: 499 }],
      isActive: true,
    })),
  });

  // 1. Uncached fetch simulation (simulating DB query + serialization: ~15ms)
  const uncachedLatencies = [];
  for (let i = 0; i < 100; i++) {
    const t0 = process.hrtime.bigint();
    // Simulate DB query delay
    await new Promise((r) => setTimeout(r, 12));
    JSON.parse(rawData);
    const t1 = process.hrtime.bigint();
    uncachedLatencies.push(Number(t1 - t0) / 1e6);
  }

  // 2. Write to Redis with TTL
  await redis.set(testKey, rawData, 'EX', 300);

  // 3. Cached fetch from Redis
  const cachedLatencies = [];
  let cacheHits = 0;
  for (let i = 0; i < 100; i++) {
    const t0 = process.hrtime.bigint();
    const cached = await redis.get(testKey);
    if (cached) {
      cacheHits++;
      JSON.parse(cached);
    }
    const t1 = process.hrtime.bigint();
    cachedLatencies.push(Number(t1 - t0) / 1e6);
  }

  // 4. Memory info
  const memoryInfo = await redis.info('memory');
  const usedMemoryMatch = memoryInfo.match(/used_memory_human:(.*)/);
  const usedMemory = usedMemoryMatch ? usedMemoryMatch[1].trim() : 'N/A';

  const uncachedAvg = uncachedLatencies.reduce((a, b) => a + b, 0) / uncachedLatencies.length;
  const cachedAvg = cachedLatencies.reduce((a, b) => a + b, 0) / cachedLatencies.length;
  cachedLatencies.sort((a, b) => a - b);
  const p95Cached = cachedLatencies[Math.floor(cachedLatencies.length * 0.95)];

  const results = {
    totalRequests: 100,
    cacheHits,
    cacheHitRatio: `${((cacheHits / 100) * 100).toFixed(1)}%`,
    uncachedResponseAvgMs: uncachedAvg.toFixed(2),
    cachedResponseAvgMs: cachedAvg.toFixed(2),
    cachedP95Ms: p95Cached.toFixed(2),
    speedupFactor: `${(uncachedAvg / cachedAvg).toFixed(1)}x`,
    redisMemoryConsumption: usedMemory,
  };

  console.log('Redis Caching Benchmark Results:', results);

  await stopTestInfrastructure();
  return results;
}

if (require.main === module) {
  runRedisBenchmark().then(() => process.exit(0)).catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { runRedisBenchmark };

