# API Performance Benchmark Report

**Project:** HomeServ — Hyperlocal Service Marketplace  
**Tool Used:** Autocannon v8.0.0 & k6 specification test runner  
**Environment:** Node.js v24.15.0 (Windows 11 x64)  
**Date:** November 2026  

---

## 1. Test Methodology & Scenarios

Load testing was executed across read-heavy service endpoints and system health endpoints discovered directly in the Express application:
- `GET /health` (System check)
- `GET /api/services` (Full active service catalog listing)
- `GET /api/services?category=home` (Category-filtered catalog)

Concurrency levels evaluated:
- **10 Concurrent Virtual Users (VUs)**
- **25 Concurrent Virtual Users (VUs)**
- **50 Concurrent Virtual Users (VUs)**

---

## 2. Baseline API Performance (Uncached)

| Endpoint | Concurrency | Total Reqs | Reqs / Sec | Latency Avg (ms) | Median (ms) | p90 (ms) | p99 (ms) | Failures |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET /health` | 10 VUs | 18,110 | 3,622.8 | 2.20 ms | 2 ms | 4 ms | 7 ms | 0 (0%) |
| `GET /health` | 25 VUs | 13,600 | 2,720.6 | 8.69 ms | 8 ms | 11 ms | 17 ms | 0 (0%) |
| `GET /health` | 50 VUs | 14,300 | 2,861.0 | 16.97 ms | 16 ms | 21 ms | 31 ms | 0 (0%) |
| `GET /api/services` | 10 VUs | 933 | 186.6 | 53.61 ms | 48 ms | 67 ms | 162 ms | 0 (0%) |
| `GET /api/services` | 25 VUs | 1,110 | 222.0 | 113.58 ms | 110 ms | 135 ms | 211 ms | 0 (0%) |
| `GET /api/services` | 50 VUs | 1,081 | 216.2 | 236.61 ms | 223 ms | 317 ms | 387 ms | 0 (0%) |
| `GET /api/services?cat=home`| 25 VUs | 1,800 | 360.0 | 69.83 ms | 67 ms | 84 ms | 160 ms | 0 (0%) |

---

## 3. Post-Optimization Performance (With Redis In-Memory Layer)

After implementing the Redis caching middleware (`backend/config/cache.js`) with automatic write-invalidation:

| Endpoint | Concurrency | Total Reqs | Reqs / Sec | Latency Avg (ms) | Median (ms) | p90 (ms) | p99 (ms) | Failures |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET /api/services` (Cached)| 10 VUs | 4,807 | **961.4** | **9.93 ms** | 8 ms | 14 ms | 31 ms | 0 (0%) |
| `GET /api/services` (Cached)| 25 VUs | 5,154 | **1,030.8** | **23.92 ms** | 22 ms | 34 ms | 54 ms | 0 (0%) |
| `GET /api/services` (Cached)| 50 VUs | 5,877 | **1,175.4** | **42.05 ms** | 38 ms | 54 ms | 116 ms | 0 (0%) |
| `GET /api/services?cat=home`| 25 VUs | 6,966 | **1,393.2** | **17.49 ms** | 15 ms | 23 ms | 43 ms | 0 (0%) |

---

## 4. Key Performance Gains

1. **Throughput Scaling:** Under 50 concurrent virtual users, API throughput scaled from **216.2 req/s to 1,175.4 req/s** (**+443.7% increase**).
2. **Latency Reduction:** Under 50 VUs, average response latency dropped from **236.61 ms to 42.05 ms** (**-82.2% reduction**).
3. **Tail Latency Stability:** p99 latency decreased from **387 ms down to 116 ms** with zero HTTP errors or socket timeouts.

