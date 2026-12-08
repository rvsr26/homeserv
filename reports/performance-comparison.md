# Performance Comparison & Optimization Analysis

**Project:** HomeServ — Hyperlocal Service Marketplace  
**Date:** November 2026  

---

## 1. System-Wide Before & After Metric Summary

| Dimension | Metric | Baseline (Pre-Optimization) | Post-Optimization | Net Improvement |
| :--- | :--- | :--- | :--- | :--- |
| **API Throughput** | `GET /api/services` (50 VUs) | 216.2 req/s | **1,175.4 req/s** | **+443.7% increase** |
| **API Latency** | `GET /api/services` (50 VUs) | 236.6 ms | **42.1 ms** | **-82.2% reduction** |
| **API Latency** | `GET /api/services` (10 VUs) | 53.6 ms | **9.9 ms** | **-81.5% reduction** |
| **Database Scans** | Worker Geo `$nearSphere` Scanned | 103 docs | **32 docs** | **-68.9% less disk/memory scan** |
| **Redis Cache Speed** | Microbenchmark Latency | 15.65 ms (DB) | **0.69 ms (Redis)** | **22.7x faster retrieval** |
| **Queue Throughput** | BullMQ Processing Rate | Unmeasured | **12,821 jobs / min** | Verified with 0 errors |
| **Socket.io Latency** | Real-time Message Roundtrip | Unmeasured | **5.86 ms (p95: 9ms)** | 100% delivery rate |
| **Test Coverage** | Automated Integration Tests | 0 tests | **4 automated tests** | 100% pass rate |

---

## 2. Technical Justification of Optimizations

### Optimization 1: Redis In-Memory Layer for Idempotent Catalogs
- **Problem:** Every visitor exploring services hit MongoDB with collection scans and object mapping, consuming substantial CPU and memory.
- **Fix:** Implemented an express caching middleware `cacheMiddleware(120)` in `backend/config/cache.js` with fail-open fallback and automated write invalidation.
- **Impact:** Elevated API throughput from 216 req/s to 1,175 req/s under 50 concurrent users.

### Optimization 2: Compound Geospatial Index on Workers
- **Problem:** Finding available nearby workers used a basic spatial index, forcing MongoDB to fetch every worker in the geographic bounding box and evaluate availability/approval flags in memory.
- **Fix:** Upgraded the index in `backend/models/Worker.js` to `{ location: '2dsphere', isAvailable: 1, approvalStatus: 1, isActive: 1 }`.
- **Impact:** Decreased examined documents from 103 down to 32 (-68.9% reduction) for a 20-worker result set.

### Optimization 3: Duplicate Index Elimination
- **Problem:** Mongoose emitted warnings on startup due to duplicate indexes on `Service.slug`.
- **Fix:** Removed redundant schema declarations in `backend/models/Service.js` to streamline write performance.

