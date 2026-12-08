# HomeServ — Hyperlocal Service Marketplace

HomeServ is a full-stack hyperlocal home-service marketplace connecting customers with nearby verified service professionals (electricians, plumbers, AC technicians) with real-time booking tracking, provider dispatch, dynamic pricing, and administrative operations.

---

## Problem Statement

Finding reliable local technicians involves fragmented discovery, opaque pricing, manual scheduling, and zero live visibility after a request is placed. HomeServ solves this by unifying service discovery, geolocation-based provider matching (`$nearSphere`), transparent tier/GST pricing, OTP-verified job completion, real-time WebSocket tracking/chat, and admin oversight in one platform.

---

## Key Features (Verified)

### Customer Features
- Browse services, search catalog (`GET /api/services/search` MongoDB fallback), and filter by category
- Service detail views with multi-tier pricing plans and FAQs
- 3-step booking flow with GPS coordinate detection, immediate vs. scheduled slots, promo code validation, and GST calculation
- Razorpay order creation & HMAC signature verification (requires valid Razorpay keys)
- Live booking tracker with status timeline, real-time Socket.IO chat, provider coordinates, 4-digit completion OTP, and booking cancellation
- Customer dashboard with booking history filtering, wallet balance display, and post-completion star/comment reviews
- Subscription plans viewer (`/subscription`)

### Service Provider (Worker) Features
- Provider signup with primary skill & experience selection (pending admin verification)
- Provider dashboard (`/worker/dashboard`) to toggle Online/Available status with GPS coordinates
- View open matching requests, atomically accept/reject bookings (`findOneAndUpdate` race guard), advance job stages (`en_route` → `arrived` → `in_progress`), and verify completion OTP
- Earnings & completed job tracking

### Admin Features
- Role-protected Admin Panel (`/admin`) with live dashboard KPIs, revenue trends, and recent bookings
- Worker approval/rejection management (`/admin/workers`)
- Booking oversight, filtering, pagination, and dispute flagging (`/admin/bookings`)
- Service catalog creation & soft-deactivation (`/admin/services`)
- User search & account deactivation (`/admin/users`)
- Top workers & city-wise revenue analytics (`/admin/analytics`)

---

## User Roles

| Role | Access & Capabilities |
| :--- | :--- |
| **`customer`** | Browse services, apply promos, create/cancel bookings, pay via Razorpay, track live updates/chat, submit reviews |
| **`worker`** | Pending admin approval on signup; toggle online/availability, accept/reject jobs, update job statuses, verify completion OTP |
| **`admin`** | Full platform dashboard, approve/reject workers, manage services, mark disputed bookings, ban users, view analytics |

---

## Technology Stack

- **Web Frontend**: Next.js `14.2.3` (App Router), React `18.3.1`, Framer Motion, Socket.IO Client `4.7.5`, Lucide React, React Hot Toast
- **Backend API**: Node.js, Express `4.19.2`, Mongoose `8.4.0`, Socket.IO `4.7.5`, Passport Google OAuth 2.0, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, Winston
- **Database & Cache/Queue**: MongoDB (`2dsphere` geospatial + compound indexes), Redis (`ioredis` cache-aside middleware), BullMQ `5.4.2` (notifications, payments, ml-jobs, fraud-scans queues)
- **Payments & Push**: Razorpay Node SDK `2.9.2` (HMAC SHA-256 verification & webhook handler), Firebase Admin SDK (optional FCM push)
- **ML Microservice**: Python FastAPI `0.111.0`, Uvicorn, `vaderSentiment`, `scikit-learn` (`IsolationForest`)
- **Mobile Apps (Separate Expo Clients)**: React Native / Expo `~51.0.0` in `mobile/customer-app` and `mobile/worker-app`
- **Infra Manifests (Templates)**: Dockerfiles (`web/Dockerfile`, `ml/Dockerfile`), Kubernetes (`k8s/*.yml`), Kong (`kong/kong.yml`), Nginx (`nginx/nginx.conf`), Prometheus/Grafana (`monitoring/`)

---

## System Architecture

```
[ Next.js Web (:3000) / Expo Mobile ]
         │  HTTP REST + Socket.IO (:5000)
         ▼
[ Express Backend Monolith (backend/server.js) ]
   ├──► MongoDB (:27017)      ──► Schemas, 2dsphere Geospatial Dispatch, Aggregations
   ├──► Redis (:6379)         ──► GET Cache-Aside (/api/services) & BullMQ Queues
   ├──► FastAPI ML (:8000)    ──► /pricing, /diagnose, /sentiment, /fraud-check, /demand
   ├──► Razorpay API          ──► Order creation, HMAC verification, refunds
   └──► Firebase Admin (opt)  ──► FCM push alerts
```

---

## Project Folder Structure

```text
homeserv/
├── backend/              # Express API, Mongoose models, BullMQ workers, Socket.IO handlers
├── web/                  # Next.js 14 App Router web application
├── ml/                   # FastAPI Python microservice (NLP diagnosis, sentiment, pricing/fraud rules)
├── mobile/               # Expo React Native customer & worker mobile templates
├── k8s/                  # Kubernetes deployment & HPA YAML templates
├── kong/ & nginx/        # API gateway & reverse proxy configuration templates
├── monitoring/           # Prometheus & Grafana configuration files
├── tests/                # Jest integration tests & Autocannon/k6 performance test scripts
├── reports/              # Architecture audit & verified performance benchmark reports
└── evidence/             # Captured raw benchmark JSON outputs & MongoDB explain plans
```

---

## Installation & Setup

### Prerequisites
- **Node.js** v18+ (tested on Node v24.15.0)
- **Python** 3.11+ (for the FastAPI ML service)
- **MongoDB** (local daemon or `mongodb-memory-server`)
- **Redis** (local Redis/Memurai on Windows, e.g., port `6379`)

### 1. Install Dependencies
```bash
# Backend
cd backend
npm install

# Web Frontend
cd ../web
npm install

# ML Service
cd ../ml
pip install -r requirements.txt
```

### 2. Environment Variables
Create `backend/.env` (from `backend/.env.example`) and `web/.env.local` (from `web/.env.local.example`) using placeholder/sandbox values:

**`backend/.env`:**
```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/homeserv
MONGO_URI=mongodb://127.0.0.1:27017/homeserv
JWT_ACCESS_SECRET=replace_with_access_secret
JWT_REFRESH_SECRET=replace_with_refresh_secret
JWT_ACCESS_EXPIRE=15m
JWT_REFRESH_EXPIRE=7d
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
ML_SERVICE_URL=http://127.0.0.1:8000
RAZORPAY_KEY_ID=rzp_test_placeholder
RAZORPAY_KEY_SECRET=replace_with_razorpay_secret
GOOGLE_CLIENT_ID=replace_with_google_client_id
GOOGLE_CLIENT_SECRET=replace_with_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/oauth/google/callback
FRONTEND_URL=http://localhost:3000
CUSTOMER_WEB_URL=http://localhost:3000
```

**`web/.env.local`:**
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_placeholder
NEXT_PUBLIC_APP_NAME=HomeServ
```

### 3. Seed Database
Ensure MongoDB is running, then seed initial services (`Electrician`, `Plumber`, `AC Repair & Service`) and Super Admin account:
```bash
cd backend
npm run seed
```

### 4. Run Locally
Start MongoDB (`:27017`) and Redis (`:6379`), then run each service in its own terminal:
```bash
# Terminal 1 — Backend API (:5000)
cd backend && npm start

# Terminal 2 — ML Microservice (:8000)
cd ml && uvicorn main:app --host 127.0.0.1 --port 8000

# Terminal 3 — Web Frontend (:3000)
cd web && npm run dev
```
Open `http://localhost:3000`.

---

## Testing & Verification

```bash
# Integration test suite (isolated mongodb-memory-server + redis-memory-server)
backend\node_modules\.bin\jest --runInBand --forceExit

# Frontend linting & production build
npm --prefix web run lint
npm --prefix web run build
```

---

## Current Limitations

- **External Credentials Required**: Live Razorpay payments/refunds, Firebase Cloud Messaging push notifications, and Google OAuth login require valid sandbox/production API keys in `.env` (fallback behavior preserves local development without crashing).
- **Single-Instance Socket.IO**: `backend/sockets/index.js` uses the default in-memory adapter (`@socket.io/redis-adapter` is not installed for multi-pod fanout).
- **ML Models**: `/pricing`, `/demand`, `/recommend`, and `/diagnose` in `ml/models/` use rule-based/heuristic logic and synthetic `IsolationForest` training data rather than trained historical production datasets; `mlflow` is referenced in `ml/pipelines/training_pipeline.py` but not bundled in `ml/requirements.txt`.
- **Elasticsearch & Cloud Storage**: `backend/config/elasticsearch.js`, `cloudinary.js`, and `s3.js` operate as local/MongoDB fallbacks when external clusters/buckets are unconfigured.
- **No `docker-compose.yml` or Backend `Dockerfile`**: Individual Dockerfiles exist for `web/` and `ml/`, while backend/infra manifests are Kubernetes templates in `k8s/`.

---

## Screenshots

Capture the following live screens for portfolio/LinkedIn showcase:
- Landing Page & Featured Services (`http://localhost:3000`)
- Services Catalog & Category Filtering (`http://localhost:3000/services`)
- Service Tier Selection & Price Breakdown (`http://localhost:3000/services/electrician`)
- 3-Step Booking Checkout (`http://localhost:3000/book`)
- Live Booking Tracker & Socket.IO Chat (`http://localhost:3000/tracking/[bookingId]`)
- Provider Hub (`/worker/dashboard`)
- Admin Overview, Worker Approval & Analytics (`/admin`, `/admin/workers`, `/admin/analytics`)
