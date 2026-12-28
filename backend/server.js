const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const http = require('http');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const mongoose = require('mongoose');
const passport = require('passport');

const { initSocket } = require('./sockets/index');
const logger = require('./config/logger');

// Routes
const authRoutes = require('./routes/auth');
const bookingRoutes = require('./routes/bookings');
const serviceRoutes = require('./routes/services');
const workerRoutes = require('./routes/workers');
const paymentRoutes = require('./routes/payments');
const reviewRoutes = require('./routes/reviews');
const notificationRoutes = require('./routes/notifications');
const adminRoutes = require('./routes/admin');
const mlRoutes = require('./routes/ml');
const oauthRoutes = require('./routes/oauth');
const promoRoutes = require('./routes/promos');
const referralRoutes = require('./routes/referrals');
const subscriptionRoutes = require('./routes/subscriptions');
const walletRoutes = require('./routes/wallet');
const campaignRoutes = require('./routes/campaigns');

const app = express();
const server = http.createServer(app);

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json({ limit: process.env.JSON_BODY_LIMIT || '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan('dev'));
app.use(passport.initialize());

// ─── Socket.io ────────────────────────────────────────────────────────────────
const io = initSocket(server);
app.use((req, _res, next) => { req.io = io; next(); });

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/workers', workerRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ml', mlRoutes);
app.use('/api/oauth', oauthRoutes);
app.use('/api/promos', promoRoutes);
app.use('/api/referrals', referralRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/campaigns', campaignRoutes);

app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// Global error handler: keep detailed diagnostics in server logs, not API responses.
app.use((err, _req, res, _next) => {
  const status = Number.isInteger(err.statusCode) ? err.statusCode
    : Number.isInteger(err.status) ? err.status : 500;
  logger.error('Unhandled request error', {
    message: err.message,
    status,
    stack: err.stack,
  });

  const message = status >= 500
    ? 'Internal server error'
    : (err.message || 'Bad request');
  res.status(status).json({ success: false, message });
});

// ─── DB + Server Start ────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    logger.info('MongoDB connected');
    server.listen(PORT, () => logger.info(`Server running on port ${PORT}`));

    // Start cron jobs
    require('./utils/cron');
    // Start queue workers
    require('./queues/workers/notificationWorker');
    require('./queues/workers/paymentWorker');
    require('./queues/workers/mlWorker');
    require('./queues/workers/fraudWorker');
  })
  .catch(err => {
    logger.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });

module.exports = { app, server };
