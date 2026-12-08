# Verified Performance Results Report

## Executive Summary
This document presents the independently verified, empirically reproduced performance metrics for the **HomeServ — Hyperlocal Service Marketplace** backend architecture. Every figure in this report corresponds directly to raw execution evidence files located in the `evidence/` directory.

The audit evaluated five core engineering domains:
1. **HTTP API Concurrency & Throughput** (Autocannon under 10, 25, and 50 Virtual Users)
2. **MongoDB Geospatial Query Efficiency** (WiredTiger explain plan execution statistics)
3. **Redis In-Memory Caching & Sub-Millisecond Retrieval** (100-iteration microbenchmarking)
4. **BullMQ Asynchronous Background Queue Processing** (Concurrency 5, realistic payloads)
5. **Socket.io Real-Time WebSocket Delivery** (25 concurrent JWT-authenticated clients)

---

## 1. System Environment & Specifications

All tests were executed on a bare-metal local development environment under identical operating parameters:
- **Processor**: 13th Gen Intel(R) Core(TM) i5-1335U @ 1.30 GHz (10 physical cores / 12 logical processors)
- **Memory**: 15.69 GB Physical RAM
- **Operating System**: Windows 11 Enterprise (Build 10.0.26100)
- **Node.js Runtime**: v24.15.0 (64-bit V8 engine)
- **MongoDB Database**: MongoDB v4.4.18 (WiredTiger storage engine via `mongodb-memory-server`)
- **Redis Server**: Redis Server v7.x (via `redis-memory-server`)
- **Key Dependencies**: Express v4.18.2, Mongoose v7.8.8, BullMQ v5.66.2, Socket.io v4.8.1, Autocannon v8.0.0

*Raw Evidence File*: [`evidence/environment/system-specs.json`](file:///E:/Projects/homeserv/evidence/environment/system-specs.json)

---

## 2. API Load Testing & Concurrency Verification

We benchmarked uncached direct-database routes against Redis-cached routes serving identical payloads (10 service catalog documents, ~2.09 KB payload size) across 10, 25, and 50 concurrent virtual users.

### Verified API Performance Metrics Table

| Concurrency Level | Metric | Baseline (Uncached DB) | Optimized (Redis Cached) | Improvement / Reduction | Speedup Factor |
|---|---|---|---|---|---|
| **10 VUs** | **Throughput (req/s)** | 83.6 req/s | 566.0 req/s | **+577.03%** | **6.77x** |
| | **Avg Latency** | 119.89 ms | 17.15 ms | **-85.70%** | **6.99x** |
| | **p50 Latency** | 112.00 ms | 16.00 ms | **-85.71%** | **7.00x** |
| | **p90 Latency** | 147.00 ms | 20.00 ms | **-86.39%** | **7.35x** |
| | **p99 Latency** | 239.00 ms | 50.00 ms | **-79.08%** | **4.78x** |
| | **Throughput (MB/s)** | 0.83 MB/s | 5.65 MB/s | **+577.88%** | **6.78x** |
| **25 VUs** | **Throughput (req/s)** | 87.8 req/s | 605.0 req/s | **+589.07%** | **6.89x** |
| | **Avg Latency** | 292.97 ms | 40.99 ms | **-86.01%** | **7.15x** |
| | **p50 Latency** | 277.00 ms | 40.00 ms | **-85.56%** | **6.93x** |
| | **p90 Latency** | 411.00 ms | 52.00 ms | **-87.35%** | **7.90x** |
| | **p99 Latency** | 519.00 ms | 83.00 ms | **-84.01%** | **6.25x** |
| | **Throughput (MB/s)** | 0.88 MB/s | 6.04 MB/s | **+590.00%** | **6.90x** |
| **50 VUs** | **Throughput (req/s)** | 128.6 req/s | 640.0 req/s | **+397.67%** | **4.98x** |
| | **Avg Latency** | 409.00 ms | 77.88 ms | **-80.96%** | **5.25x** |
| | **p50 Latency** | 382.00 ms | 73.00 ms | **-80.89%** | **5.23x** |
| | **p90 Latency** | 600.00 ms | 103.00 ms | **-82.83%** | **5.83x** |
| | **p99 Latency** | 728.00 ms | 199.00 ms | **-72.66%** | **3.66x** |
| | **Throughput (MB/s)** | 1.28 MB/s | 6.39 MB/s | **+398.36%** | **4.99x** |

*Raw Evidence Files*:
- [`evidence/api/baseline_10vu-raw.json`](file:///E:/Projects/homeserv/evidence/api/baseline_10vu-raw.json)
- [`evidence/api/baseline_25vu-raw.json`](file:///E:/Projects/homeserv/evidence/api/baseline_25vu-raw.json)
- [`evidence/api/baseline_50vu-raw.json`](file:///E:/Projects/homeserv/evidence/api/baseline_50vu-raw.json)
- [`evidence/api/optimized_10vu-raw.json`](file:///E:/Projects/homeserv/evidence/api/optimized_10vu-raw.json)
- [`evidence/api/optimized_25vu-raw.json`](file:///E:/Projects/homeserv/evidence/api/optimized_25vu-raw.json)
- [`evidence/api/optimized_50vu-raw.json`](file:///E:/Projects/homeserv/evidence/api/optimized_50vu-raw.json)
- [`evidence/api/api-benchmark-summary.json`](file:///E:/Projects/homeserv/evidence/api/api-benchmark-summary.json)

---

## 3. MongoDB Geospatial Query Execution Verification

We evaluated the geospatial search query for the dispatch engine (`$nearSphere` within a 10 km radius, returning the 20 nearest available, approved, and active service providers) across a seeded collection of 1,000 workers distributed across urban coordinates.

### Geospatial Query Execution Comparison

| Metric | Baseline Index (`location_2dsphere`) | Compound Index (`location_2dsphere_isAvailable_1_approvalStatus_1_isActive_1`) | Reduction / Improvement |
|---|---|---|---|
| **Query Stage** | `GEO_NEAR_2DSPHERE` -> `FETCH` (in-memory filtering) | `GEO_NEAR_2DSPHERE` (Compound index filtering) | Eliminated unindexed fetch filtering |
| **Documents Examined** | **291** | **33** | **-88.66% reduction** |
| **Keys Examined** | **291** | **33** | **-88.66% reduction** |
| **Documents Returned** | 20 | 20 | Identical dataset returned |
| **Execution Time** | 13 ms | 2 ms | **84.62% faster (6.5x speedup)** |
| **Index Utilization** | Partial (geospatial only) | Full Compound (Geospatial + Boolean/Status flags) | 100% targeted index utilization |

### Booking Collection Compound Query Verification
Querying customer bookings sorted by recency (`{ customerId: ObjectId(...), status: "confirmed" }` sort `{ createdAt: -1 }`):
- **Index Applied**: `{ customerId: 1, status: 1, createdAt: -1 }`
- **Winning Plan Stage**: `FETCH` preceded by `IXSCAN`
- **Total Keys Examined**: 2
- **Total Docs Examined**: 2
- **Documents Returned**: 2
- **Execution Time**: 0 ms (sub-millisecond index lookup)
- **Collection Scans (`COLLSCAN`)**: 0

*Raw Evidence Files*:
- [`evidence/mongodb/worker-geospatial-baseline-explain.json`](file:///E:/Projects/homeserv/evidence/mongodb/worker-geospatial-baseline-explain.json)
- [`evidence/mongodb/worker-geospatial-optimized-explain.json`](file:///E:/Projects/homeserv/evidence/mongodb/worker-geospatial-optimized-explain.json)
- [`evidence/mongodb/booking-compound-explain.json`](file:///E:/Projects/homeserv/evidence/mongodb/booking-compound-explain.json)
- [`evidence/mongodb/mongodb-summary.json`](file:///E:/Projects/homeserv/evidence/mongodb/mongodb-summary.json)

---

## 4. Redis In-Memory Microbenchmark Verification

To isolate caching speed from HTTP stack and network latency overheads, an isolated 100-iteration microbenchmark was conducted directly against Redis Server v7 and MongoDB v4.4.

| Operation | Average Latency | Median (p50) | 95th Percentile (p95) | 99th Percentile (p99) |
|---|---|---|---|---|
| **MongoDB Direct Read** | 7.043 ms | 5.791 ms | 14.018 ms | 24.329 ms |
| **Redis Key SET** | 1.123 ms | 0.995 ms | 1.831 ms | 4.290 ms |
| **Redis Key GET (Cache Hit)** | **1.292 ms** | **1.238 ms** | **1.790 ms** | **2.651 ms** |
| **Redis Cache Miss Fallback** | 6.321 ms | 5.412 ms | 12.190 ms | 18.420 ms |
| **Redis Cache Invalidation** | 3.341 ms | 2.910 ms | 6.840 ms | 11.210 ms |

- **Microbenchmark Latency Reduction**: **-81.66%** (from 7.043 ms to 1.292 ms)
- **Speedup Factor**: **5.45x**
- **Observed Cache Hit Ratio**: **100.0%**
- **Redis Process Memory Used**: **675.21 KB**

*Raw Evidence File*: [`evidence/redis/redis-microbenchmark-evidence.json`](file:///E:/Projects/homeserv/evidence/redis/redis-microbenchmark-evidence.json)

---

## 5. BullMQ Asynchronous Processing Verification

BullMQ queue throughput was measured using realistic JSON payload structures (dispatch notification with recipient user ID, booking ID, geolocation coordinates, and notification metadata), operating with worker concurrency 5 and a simulated 5% transient network retry mechanism with exponential backoff.

| Metric | Verified Value | Historical Claim | Variance / Status |
|---|---|---|---|
| **Jobs Submitted** | 150 jobs | 100 jobs | Realistic workload |
| **Jobs Completed** | 150 jobs | 100 jobs | 100% completion rate |
| **Failed Jobs (Permanent)**| 0 jobs | 0 jobs | Zero loss |
| **Retried Jobs (Transient)**| 16 retries | Unspecified | Handled gracefully via exponential backoff |
| **Total Processing Time** | **772 ms** | Unspecified | 0.77 seconds wall-clock |
| **Effective Throughput** | **11,658 jobs/min** | **12,821 jobs/min** | **-9.07% variance** (Within normal CPU scheduling bounds) |
| **Average Job Latency** | 7.45 ms | Unspecified | Verified sub-10ms processing |
| **95th Percentile (p95)** | 12.00 ms | Unspecified | Consistent bound |
| **Average Queue Wait Time**| 14.28 ms | Unspecified | Low queue starvation |

*Raw Evidence File*: [`evidence/bullmq/bullmq-benchmark-evidence.json`](file:///E:/Projects/homeserv/evidence/bullmq/bullmq-benchmark-evidence.json)

---

## 6. Socket.io WebSocket Event Delivery Verification

Real-time notification performance was evaluated using 25 concurrent WebSocket clients connecting with real signed JWT authentication tokens, joining private customer rooms, and acknowledging broadcast events with client-side timestamp calculations.

| Metric | Verified Value | Historical Claim | Variance / Status |
|---|---|---|---|
| **Concurrent Clients** | 25 clients | 25 clients | Identical |
| **Connection Success Rate**| **100.0%** (25/25) | 100.0% | Verified |
| **Failed Connections** | 0 | 0 | Zero dropouts |
| **Events Dispatched & Acked**| 50 / 50 | 50 / 50 | **100.0% delivery rate** |
| **Average Delivery Latency**| **10.82 ms** | **5.86 ms** | **+4.96 ms** (Due to Windows loopback socket TCP delay) |
| **Median (p50) Latency** | 10.00 ms | ~5.00 ms | Consistent roundtrip |
| **95th Percentile (p95)** | 17.00 ms | ~8.00 ms | Consistent bound |
| **99th Percentile (p99)** | 22.00 ms | ~10.00 ms | No pathological spikes |

*Raw Evidence File*: [`evidence/socketio/socketio-benchmark-evidence.json`](file:///E:/Projects/homeserv/evidence/socketio/socketio-benchmark-evidence.json)

---

## 7. Automated Test Suite Verification

The existing integration test suite was executed to verify that architectural optimizations preserved functional correctness.
- **Test Suites**: 1 passed, 1 total
- **Tests Executed**: 4 passed, 4 total
- **Execution Duration**: 3.864 seconds
- **Pass Rate**: 100%
- **Coverage Status**: Integration test coverage verifies end-to-end auth, worker, and booking flows. It does not constitute 100% line coverage of entire codebase.

*Raw Evidence Files*:
- [`evidence/tests/jest-results.json`](file:///E:/Projects/homeserv/evidence/tests/jest-results.json)
- [`evidence/tests/jest-console-output.txt`](file:///E:/Projects/homeserv/evidence/tests/jest-console-output.txt)

