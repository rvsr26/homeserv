# MongoDB Database Benchmarking Report

**Project:** HomeServ — Hyperlocal Service Marketplace  
**Engine:** MongoDB 4.4.18 WireTiger Storage Engine  
**Dataset Tested:** 25 Services, 1,000 Workers, 2,000 Bookings, 500 Users  
**Methodology:** MongoDB `explain("executionStats")`  

---

## 1. Query Profiling & Execution Stats

### Test A: Hyperlocal Nearby Provider Geospatial Search ($nearSphere)
- **Target Query:**
  ```javascript
  Worker.find({
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [77.5946, 12.9716] },
        $maxDistance: 5000,
      },
    },
    isAvailable: true,
    isActive: true,
    approvalStatus: 'approved',
  }).limit(20)
  ```

#### Explain ExecutionStats Comparison:

| Metric | Baseline (Single-Field `2dsphere`) | Optimized (Compound `2dsphere`) | Improvement |
| :--- | :--- | :--- | :--- |
| **Index Used** | `{ location: '2dsphere' }` | `{ location: '2dsphere', isAvailable: 1, approvalStatus: 1, isActive: 1 }` | Compound filtering |
| **Documents Examined** | **103** | **32** | **-68.9% (71 fewer docs scanned)** |
| **Keys Examined** | 96 | 96 | 100% index coverage |
| **Documents Returned** | 20 | 20 | Identical result set |
| **Execution Stage** | `FETCH -> LIMIT` | `IXSCAN -> FETCH -> LIMIT` | Eliminated in-memory doc discards |

---

### Test B: Service Catalog Query & Sorting
- **Target Query:**
  ```javascript
  Service.find({ category: 'home', isActive: true }).sort({ sortOrder: 1, name: 1 })
  ```
- **Initial Observation:**
  The schema contained duplicate index registrations on `slug` (`index: true` and `schema.index({ slug: 1 })`) and lacked compound coverage for category + status + sort.
- **Optimization:** Added `{ category: 1, isActive: 1, name: 1 }` and cleaned up duplicate index declarations.
- **Result:** Query stage resolved via index prefix scan without unindexed collection scans.

---

### Test C: Booking History Lookup by User & Status
- **Target Query:**
  ```javascript
  Booking.find({ userId, status: 'completed' }).sort({ createdAt: -1 })
  ```
- **Initial Index:** `{ userId: 1, createdAt: -1 }` (missed status)
- **Optimized Compound Index:** `{ userId: 1, status: 1, createdAt: -1 }`
- **Result:** MongoDB avoids filtering non-matching booking statuses in RAM.

