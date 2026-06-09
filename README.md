# HomeServ - Hyperlocal Service SuperApp

HomeServ is a comprehensive, production-grade hyperlocal service application (like UrbanClap / TaskRabbit), connecting users with skilled home service professionals (electricians, plumbers, AC repair, etc.) securely and efficiently.

## Features

*   **Consumer Web & Mobile App**: Intuitive UI to browse services, see dynamic pricing, select service tiers, and book appointments.
*   **Worker Mobile App**: For professionals to receive real-time job alerts, accept/reject bookings, navigate to users, and complete services via OTP.
*   **Admin Dashboard**: Manage services, workers, users, view analytics, process payouts, and resolve disputes.
*   **Real-time Dispatch Engine**: Geo-indexed worker search using MongoDB 2d-sphere indexes and WebSocket-based immediate dispatch.
*   **Dynamic Pricing**: Algorithm based on demand, worker availability, and priority/rush fees.
*   **Machine Learning Microservice**: Integrated Python-based ML service for demand forecasting, dynamic pricing optimization, fraud detection, and maintenance predictions.
*   **Payment & Wallet system**: Fully integrated with Razorpay for card/UPI payments, automatic refunds, and internal wallet credits.
*   **Robust Background Queues**: BullMQ & Redis powered queues handling notifications, payment reconciliation, and email jobs transparently.
*   **Marketing & Promotions**: Campaign engine for emails/pushes, promo code generation, and referral rewards system.

## Technology Stack

### Frontend & Mobile
*   **Web App**: Next.js (App Router), React, Framer Motion, Zustand, Tailwind / Vanilla CSS.
*   **Mobile Apps**: React Native, Expo, Expo Router, React Native Maps.

### Backend
*   **Runtime & Framework**: Node.js, Express.js.
*   **Database**: MongoDB (Mongoose) with Geo-Spatial indexing.
*   **Caching & Queues**: Redis, BullMQ.
*   **Authentication**: JWT, Google OAuth 2.0, Firebase Authentication / Push Notifications.
*   **Payments**: Razorpay SDK.
*   **Real-time**: Socket.io.

### ML & Infrastructure
*   **Machine Learning**: Python, Scikit-learn, Pandas (Job Forecasting & Fraud Detection).
*   **Containerization**: Docker, Docker Compose.
*   **Orchestration**: Kubernetes (Deployments, Services, Ingress, ConfigMaps).
*   **API Gateway**: Kong.
*   **Monitoring**: Prometheus, Grafana.

## Getting Started

### Prerequisites
*   Node.js (v18+)
*   MongoDB Instance
*   Redis Instance
*   Docker & Kubernetes (for production deployment)
*   Firebase Service Account & Razorpay Keys

### Installation

1.  **Clone the repository**
    ```bash
    git clone https://github.com/rvsr26/homeserv.git
    cd homeserv
    ```

2.  **Environment Variables**
    Review `.env.example` files in the `web` and `backend` directories and set up your local `.env.local` or `.env` files accordingly.

3.  **Run Backend**
    ```bash
    cd backend
    npm install
    npm run dev
    ```

4.  **Run Web Frontend**
    ```bash
    cd web
    npm install
    npm run dev
    ```

5.  **Run Mobile Apps**
    ```bash
    cd mobile/customer-app
    npm install
    npm start
    ```

## Architecture

HomeServ utilizes a microservices-aligned monolithic backend to serve various frontend clients, load-balanced via Nginx or Kong API Gateway when deployed via Kubernetes. Background tasks are offloaded to Redis-backed queues, leaving the core event loop free for realtime WebSocket matching between users and workers.

## License

This project is licensed under the MIT License.


<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->

<!-- Update: optimization and refinement -->