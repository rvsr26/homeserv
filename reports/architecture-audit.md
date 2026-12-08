# Architecture & Codebase Engineering Audit

**Project:** HomeServ — Hyperlocal Service Marketplace  
**Audit Date:** November 2026  
**Auditor Role:** Senior Backend Performance Engineer & Software Architect  

---

## 1. System Architecture Overview

HomeServ is structured as a service marketplace connecting consumers with nearby service professionals (plumbers, electricians, cleaners, technicians) via an Express.js backend, MongoDB datastore, Redis caching & message broker, BullMQ asynchronous job queues, and real-time bidirectional communication via Socket.io.

```mermaid
flowchart TD
    Client["Client Applications (Web / Mobile)"]
    Nginx["Reverse Proxy / Nginx / Kong Gateway"]
    Express["Express REST API (port 5000)"]
    SocketIO["Socket.io Server (WebSocket)"]
    Mongo[("MongoDB Replica / Cluster")]
    Redis[("Redis In-Memory Store")]
    BullMQ["BullMQ Workers (Payment, Notif, ML, Fraud)"]
    Firebase["Firebase FCM (Push)"]
    Razorpay["Razorpay Gateway"]

    Client -->|HTTP / REST| Nginx
    Client -->|WS Transport| SocketIO
    Nginx --> Express
    Express --> Mongo
    Express --> Redis
    Express --> BullMQ
    SocketIO --> Mongo
    BullMQ --> Redis
    BullMQ --> Firebase
    BullMQ --> Razorpay
    Express --> Razorpay
```

---

## 2. Request Lifecycle & Database Interaction Flow

1. **Incoming Request:** An HTTP request enters Express (`backend/server.js`).
2. **Global Middlewares:**
   - CORS validation (`process.env.FRONTEND_URL`)
   - Body parsers (`express.json()`, `express.urlencoded()`)
   - Cookie parser & Morgan request logger
   - Passport initialization (`passport.initialize()`)
   - Socket.io reference attachment (`req.io = io`)
3. **Route Handling & Authentication:**
   - Routes mounted under `/api/*` (e.g., `/api/services`, `/api/bookings`, `/api/workers`).
   - Authentication middleware (`backend/middlewares/auth.js`) intercepts requests requiring credentials, parses `Bearer <token>`, verifies signature via `JWT_ACCESS_SECRET`, and performs an immediate Mongoose `findById` query on `User` or `Worker` to attach `req.user`.
4. **Validation:** `express-validator` schema rules checked in `backend/middlewares/validate.js`.
5. **Database Queries:** Controller queries MongoDB collections using Mongoose models (`Service`, `Worker`, `Booking`, etc.).
6. **Response Serialization:** JSON payload returned to client.

---

## 3. Asynchronous Job & Real-time Event Flow

### BullMQ Background Job Flow
- Queue initialization in `backend/queues/index.js` connects to Redis using `REDIS_HOST` and `REDIS_PORT`.
- Queues: `notifications`, `payments`, `ml-jobs`, `fraud-scans`, `emails`.
- Workers in `backend/queues/workers/`:
  - `notificationWorker.js`: Handles push notifications (Firebase) and database persistence.
  - `paymentWorker.js`: Reconciles Razorpay orders, verifies webhook signatures, and triggers refunds.
  - `mlWorker.js`: Staggers predictive maintenance queries and dynamic demand pricing recalculations.
  - `fraudWorker.js`: Evaluates transaction anomaly flags and account velocity rules.

### Socket.io Real-time Event Flow
- Real-time hub configured in `backend/sockets/index.js`.
- JWT handshake authentication attaches `socket.userId` and `socket.actorType`.
- Sockets join personal rooms (`user_<id>` or `worker_<id>`) and room-based channels (`booking_<bookingId>`).
- Events handled:
  - `join_booking` / `leave_booking`
  - `worker_location`: Broadcasts real-time worker GPS updates to customer rooms.
  - `chat_message`: Bidirectional customer-worker in-booking messaging with sender echo confirmation.
  - `typing`: Live typing indicators.

---

## 4. Identified Architectural Bottlenecks & Critical Defects

During our comprehensive audit of the backend entry points, middlewares, models, and routes, several key bottlenecks and missing practices were uncovered:

### Bottleneck 1: Database Query Overhead on Every Authenticated Request (Auth Middleware)
- **File:** `backend/middlewares/auth.js`
- **Issue:** Every single request with a JWT runs `await User.findById(decoded.id).select('-passwordHash -refreshToken')` or `Worker.findById(...)`. For high-throughput read endpoints, this causes severe database query multiplication (1 DB query per authenticated API call) rather than reading cached sessions or trusting signed claims.

### Bottleneck 2: Lack of HTTP Layer Redis Caching on Read-Heavy Endpoints
- **File:** `backend/routes/services.js` (`GET /api/services`, `GET /api/services/:slug`)
- **Issue:** Service catalogs and categories change infrequently but receive high query volume. There was zero Redis caching implemented on service lookups; every call executes a full database query and serialization.

### Bottleneck 3: Unindexed MongoDB Queries & Inefficient Sorting
- **File:** `backend/routes/services.js` (`GET /api/services`)
- **Issue:** The query `Service.find(filter).sort({ sortOrder: 1, name: 1 })` sorts on `sortOrder` and `name`, but the index only existed on `{ category: 1, isActive: 1 }` and `{ slug: 1 }`. This triggers memory-based in-RAM sorting on MongoDB.
- **File:** `backend/routes/bookings.js`
- **Issue:** Querying bookings by status and date relies on single-field indexes without compound coverage for common filter combinations (`userId + status`).

### Bottleneck 4: Geospatial Search Over-fetching & Missing Compound 2dsphere Coverage
- **File:** `backend/routes/workers.js` (`GET /api/workers/nearby`)
- **Issue:** The geospatial query on `Worker` uses `$nearSphere` with filters for `isOnline`, `isAvailable`, `isActive`, and `approvalStatus`. However, `Worker.js` only defined `workerSchema.index({ location: '2dsphere' })`. Without a compound index (`{ location: '2dsphere', isAvailable: 1, approvalStatus: 1, isActive: 1 }`), MongoDB must examine every spatial match in the radius and filter in memory.

### Bottleneck 5: Socket.io Database Write Contention on Location Updates
- **File:** `backend/sockets/index.js`
- **Issue:** On every `worker_location` event, the server immediately executes `await Worker.findByIdAndUpdate(userId, ...)`. Under load with 100+ active workers streaming GPS every 2–5 seconds, this creates excessive write IOPS on MongoDB instead of buffering or throttling into Redis.

### Bottleneck 6: Missing HTTP Compression and Missing Tests
- **Issue:** `server.js` lacked `compression()` middleware, causing increased bandwidth usage on JSON payloads.
- **Issue:** Zero automated tests existed in the repository prior to this engineering audit.

---

## 5. Next Steps
1. Execute baseline benchmarking across API endpoints, MongoDB queries, Redis cache, BullMQ queues, and Socket.io.
2. Implement targeted optimizations with zero regression to business logic.
3. Re-benchmark and record verifiable before/after metrics.

