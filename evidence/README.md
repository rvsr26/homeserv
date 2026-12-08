# HomeServ Performance Benchmark Evidence Package

This directory contains verified, non-fabricated raw performance benchmark outputs, execution statistics, system specifications, and query plans captured during the independent performance audit of **HomeServ — Hyperlocal Service Marketplace**.

## Directory Structure

```
evidence/
├── environment/
│   └── system-specs.json
├── api/
│   ├── baseline_10vu-raw.json
│   ├── baseline_25vu-raw.json
│   ├── baseline_50vu-raw.json
│   ├── optimized_10vu-raw.json
│   ├── optimized_25vu-raw.json
│   ├── optimized_50vu-raw.json
│   └── api-benchmark-summary.json
├── mongodb/
│   ├── worker-geospatial-baseline-explain.json
│   ├── worker-geospatial-optimized-explain.json
│   ├── booking-compound-explain.json
│   └── mongodb-summary.json
├── redis/
│   └── redis-microbenchmark-evidence.json
├── bullmq/
│   └── bullmq-benchmark-evidence.json
├── socketio/
│   └── socketio-benchmark-evidence.json
└── tests/
    ├── jest-results.json
    └── jest-console-output.txt
```

---

## File Contents & Description

### 1. `environment/system-specs.json`
- **Purpose**: Document exact execution conditions, OS kernel version, CPU topology, system memory, Node.js runtime, MongoDB engine, Redis daemon, and installed package versions.
- **Key Details**: 
  - CPU: 13th Gen Intel Core i5-1335U (10 cores, 12 logical processors)
  - RAM: 15.69 GB Physical Memory
  - OS: Windows 11 Enterprise (10.0.26100)
  - Node.js: v24.15.0
  - MongoDB Engine: MongoDB 4.4.18 (WiredTiger Storage Engine)
  - Redis Server: Redis Server v7.x

### 2. `api/`
- **Raw Autocannon Execution Metrics**:
  - `baseline_10vu-raw.json`, `baseline_25vu-raw.json`, `baseline_50vu-raw.json`: Uncached `/api/baseline/services` endpoint testing MongoDB direct querying with full response serialization under 10, 25, and 50 Virtual Users (5s sustained load).
  - `optimized_10vu-raw.json`, `optimized_25vu-raw.json`, `optimized_50vu-raw.json`: Redis-cached `/api/optimized/services` endpoint testing in-memory key-value delivery under identical concurrency and duration.
  - `api-benchmark-summary.json`: Aggregated comparison metrics including total requests, req/sec, throughput bytes/sec, p50, p90, p99, and zero error/timeout counts.

### 3. `mongodb/`
- **Raw Query Explain Plans (`executionStats`)**:
  - `worker-geospatial-baseline-explain.json`: Query execution plan for `$nearSphere` geospatial lookup with single 2dsphere index (`location_2dsphere`). Demonstrates `totalDocsExamined: 291` and stage `IXSCAN` + in-memory filtering.
  - `worker-geospatial-optimized-explain.json`: Query execution plan for identical coordinates with compound 2dsphere index (`location_2dsphere_isAvailable_1_approvalStatus_1_isActive_1`). Demonstrates index intersection reducing `totalDocsExamined: 33` to return 20 workers.
  - `booking-compound-explain.json`: Query execution plan demonstrating compound index `{ customerId: 1, status: 1, createdAt: -1 }` with zero collection scans.
  - `mongodb-summary.json`: Metric extraction comparison table.

### 4. `redis/redis-microbenchmark-evidence.json`
- **Redis Microbenchmark Suite**:
  - Microsecond-accurate performance comparison over 100 isolated iterations.
  - Measures MongoDB direct document retrieval vs. Redis key GET/SET operations.
  - Demonstrates cache hit ratio (100%), cache miss fallback timing, and invalidation speed.

### 5. `bullmq/bullmq-benchmark-evidence.json`
- **Background Queue Processing Suite**:
  - Real job payload test (150 jobs with worker concurrency 5 and simulated transient 5% retry with exponential backoff).
  - Records total jobs completed (150), failed (0), retried (16), total processing time (772ms), effective throughput (11,658 jobs/min), and queue wait latency (14.28ms).

### 6. `socketio/socketio-benchmark-evidence.json`
- **Real-time Event Transport Suite**:
  - 25 concurrent authenticated Socket.io clients connecting over WebSocket transport with JWT authentication.
  - 50 room-scoped event deliveries with client-side timestamp roundtrip acknowledgements.
  - Records connection success rate (100%), delivery rate (100%), average delivery latency (10.82ms), p50 (10ms), p95 (17ms), and p99 (22ms).

### 7. `tests/`
- **Jest Test Suite Execution**:
  - `jest-results.json`: Machine-readable Jest output proving 1 test suite, 4 integration tests executed and passed (0 failed, 0 skipped).
  - `jest-console-output.txt`: Raw terminal output capturing test execution.

---

## Reproduction Instructions

To reproduce all benchmarks independently:

1. **Environment Setup**:
   ```bash
   cd e:/Projects/homeserv
   $env:NODE_PATH="E:\Projects\homeserv\backend\node_modules"
   ```

2. **Run MongoDB Query Explain Benchmark**:
   ```powershell
   node tests\performance\capture-mongo-evidence.js
   ```

3. **Run Redis Microbenchmark**:
   ```powershell
   node tests\performance\capture-redis-evidence.js
   ```

4. **Run BullMQ Queue Throughput Benchmark**:
   ```powershell
   node tests\performance\capture-bullmq-evidence.js
   ```

5. **Run Socket.io Delivery Benchmark**:
   ```powershell
   node tests\performance\capture-socket-evidence.js
   ```

6. **Run Full API HTTP Load Test Suite**:
   ```powershell
   node tests\performance\capture-api-evidence.js
   ```

7. **Run Integration Tests**:
   ```powershell
   backend\node_modules\.bin\jest.cmd --runInBand --forceExit
   ```

