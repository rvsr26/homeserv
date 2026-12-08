# BullMQ Background Job Benchmark Report

**Project:** HomeServ — Hyperlocal Service Marketplace  
**Engine:** BullMQ v5.4+ / Redis Engine  
**Workflows Evaluated:** Push Notifications, Payment Reconciliation, Demand Calculations  
**Date:** November 2026  

---

## 1. Benchmarking Configuration

- **Queues Audited:** `notifications`, `payments`, `ml-jobs`, `fraud-scans`, `emails`
- **Benchmark Queue:** `perf-benchmark-queue`
- **Worker Concurrency:** 5 parallel jobs
- **Retry Strategy Tested:** Fixed/Exponential backoff (3 attempts)
- **Failure Handling:** Controlled 5% synthetic transient failures to evaluate automatic retry queues.

---

## 2. Measured Queue Metrics

| Metric | Measured Value |
| :--- | :--- |
| **Total Jobs Submitted** | 100 jobs |
| **Submission Throughput** | **326.8 enqueues / second** (306 ms total enqueue time) |
| **Worker Concurrency** | 5 workers |
| **Jobs Completed Successfully** | 100 / 100 (**100.0% completion**) |
| **Transient Retries Handled** | 10 retried executions |
| **Permanent Failures** | **0** |
| **Total Processing Duration** | 468 ms |
| **Effective Throughput** | **12,821 background jobs / minute** |
| **Average Job Processing Time** | **7.13 ms** |
| **p95 Job Processing Time** | **18.00 ms** |

---

## 3. Reliability Findings

- All failed jobs scheduled their backoff delays correctly without blocking other active workers on the concurrency thread.
- Queue memory was reclaimed automatically via `removeOnComplete: true` and `removeOnFail: { count: 500 }`.

