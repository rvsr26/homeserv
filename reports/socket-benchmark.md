# Socket.io Real-Time Benchmarking Report

**Project:** HomeServ — Hyperlocal Service Marketplace  
**Transport:** WebSocket protocol  
**Events Audited:** Handshake JWT auth, `join_booking`, `chat_message`, `chat_message_sent`  
**Date:** November 2026  

---

## 1. Test Harness Methodology

Unlike basic server-side emission timers, this benchmark instantiated a cluster of 25 concurrent `socket.io-client` agents with real JWT access tokens signed with `JWT_ACCESS_SECRET`. Each client joined booking rooms, published bidirectional chat messages, and calculated end-to-end event delivery latency using client-originated timestamp acknowledgments.

---

## 2. Verified Metrics

| Metric | Measured Value |
| :--- | :--- |
| **Concurrent WebSocket Connections Attempted** | 25 |
| **Connections Established Successfully** | 25 (**100.0%**) |
| **Connection Handshake Errors** | 0 |
| **Total Messages Dispatched** | 50 messages |
| **Deliveries Acknowledged by Server** | 50 messages |
| **Event Delivery Success Rate** | **100.0%** |
| **Average End-to-End Latency** | **5.86 ms** |
| **Median (p50) Latency** | **6.00 ms** |
| **p95 Latency** | **9.00 ms** |
| **p99 Latency** | **12.00 ms** |

---

## 3. Findings & Recommendations

- Handshake JWT decoding executed swiftly (<1ms per connection).
- End-to-end messaging latency remained strictly sub-15ms across all virtual clients.
- To prevent database write bottlenecks during high-frequency GPS tracking (`worker_location` events), worker coordinates should be written to Redis geo-hashes or throttled every 3 seconds rather than triggering immediate MongoDB update queries per packet.

