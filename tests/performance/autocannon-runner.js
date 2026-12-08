const autocannon = require('autocannon');

async function runAutocannonLoadTest({ url = 'http://localhost:5000/api/services', connections = 25, duration = 10 }) {
  return new Promise((resolve, reject) => {
    autocannon(
      {
        url,
        connections,
        duration,
        pipelining: 1,
      },
      (err, result) => {
        if (err) return reject(err);
        resolve({
          url,
          connections,
          durationSeconds: duration,
          requestsTotal: result.requests.total,
          requestsPerSecond: result.requests.average,
          throughputBytesPerSec: result.throughput.average,
          latencyAvgMs: result.latency.average,
          latencyMedianMs: result.latency.p50,
          latencyP90Ms: result.latency.p90,
          latencyP95Ms: result.latency.p95,
          latencyP99Ms: result.latency.p99,
          errors: result.errors,
          timeouts: result.timeouts,
          non2xx: result.non2xx,
        });
      }
    );
  });
}

module.exports = { runAutocannonLoadTest };

