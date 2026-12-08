const request = require('supertest');
const express = require('express');
const { startTestInfrastructure, stopTestInfrastructure } = require('../performance/test-infra');

const Service = require('../../backend/models/Service');
const User = require('../../backend/models/User');
const Worker = require('../../backend/models/Worker');
const Booking = require('../../backend/models/Booking');

const authRoutes = require('../../backend/routes/auth');
const bookingRoutes = require('../../backend/routes/bookings');
const workerRoutes = require('../../backend/routes/workers');
const adminRoutes = require('../../backend/routes/admin');
const serviceRoutes = require('../../backend/routes/services');
const reviewRoutes = require('../../backend/routes/reviews');

describe('HomeServ End-to-End Workflows Integration Tests', () => {
  let app;
  let infra;
  let adminToken;
  let customerToken;
  let workerToken;
  let worker2Token;
  let service;
  let bookingId;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test_access_secret';
    process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_refresh_secret';
    process.env.PLATFORM_COMMISSION_RATE = '0.20';

    infra = await startTestInfrastructure();
    process.env.REDIS_HOST = infra.redisHost;
    process.env.REDIS_PORT = String(infra.redisPort);

    app = express();
    app.use(express.json());
    const noopIo = { to: () => ({ emit: () => {} }) };
    app.use((req, _res, next) => { req.io = noopIo; next(); });
    app.use('/api/auth', authRoutes);
    app.use('/api/bookings', bookingRoutes);
    app.use('/api/workers', workerRoutes);
    app.use('/api/admin', adminRoutes);
    app.use('/api/services', serviceRoutes);
    app.use('/api/reviews', reviewRoutes);

    service = await Service.create({
      name: 'Electrician',
      slug: 'electrician',
      category: 'home',
      description: 'Electrical repairs',
      basePrice: 29900,
      pricingTiers: [{ label: 'Basic Repair', description: 'Switches', basePrice: 29900 }],
      isActive: true,
    });

    await User.create({
      name: 'Admin User',
      phone: '9999990001',
      passwordHash: 'Admin@1234',
      role: 'admin',
    });

    const adminLogin = await request(app)
      .post('/api/auth/user/login')
      .send({ phone: '9999990001', password: 'Admin@1234' });
    adminToken = adminLogin.body.accessToken;
  });

  afterAll(async () => {
    await stopTestInfrastructure();
  });

  test('Customer and Worker registration, admin approval, and /workers/me work properly', async () => {
    const custRes = await request(app).post('/api/auth/user/register').send({
      name: 'Alice Customer',
      phone: '9876543210',
      password: 'Password123',
    });
    expect(custRes.status).toBe(201);
    customerToken = custRes.body.accessToken;

    const w1Res = await request(app).post('/api/auth/worker/register').send({
      name: 'Bob Electrician',
      phone: '9876543211',
      password: 'Password123',
      skills: [service._id],
      experienceYears: 4,
    });
    expect(w1Res.status).toBe(201);

    const w2Res = await request(app).post('/api/auth/worker/register').send({
      name: 'Charlie Electrician',
      phone: '9876543212',
      password: 'Password123',
      skills: [service._id],
    });
    expect(w2Res.status).toBe(201);

    // Unapproved worker login fails with 403
    const denied = await request(app).post('/api/auth/worker/login').send({
      phone: '9876543211',
      password: 'Password123',
    });
    expect(denied.status).toBe(403);

    // Admin approves both workers
    await request(app).patch(`/api/admin/workers/${w1Res.body.workerId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`).expect(200);
    await request(app).patch(`/api/admin/workers/${w2Res.body.workerId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`).expect(200);

    const w1Login = await request(app).post('/api/auth/worker/login').send({
      phone: '9876543211', password: 'Password123',
    });
    const w2Login = await request(app).post('/api/auth/worker/login').send({
      phone: '9876543212', password: 'Password123',
    });
    workerToken = w1Login.body.accessToken;
    worker2Token = w2Login.body.accessToken;

    const meRes = await request(app).get('/api/workers/me')
      .set('Authorization', `Bearer ${workerToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.name).toBe('Bob Electrician');

    // Toggle online + geospatial nearby lookup
    await request(app).patch('/api/workers/me/availability')
      .set('Authorization', `Bearer ${workerToken}`)
      .send({ isOnline: true, lng: 77.5946, lat: 12.9716 })
      .expect(200);

    const nearby = await request(app)
      .get(`/api/workers/nearby?lng=77.5946&lat=12.9716&serviceId=${service._id}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(nearby.status).toBe(200);
    expect(nearby.body.count).toBe(1);
  });

  test('Booking creation, atomic accept race condition, OTP completion, and review', async () => {
    const createRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        serviceId: service._id,
        pricingTierLabel: 'Basic Repair',
        scheduledAt: new Date(Date.now() + 3600000).toISOString(),
        isImmediate: false,
        address: { line1: '100 MG Road', city: 'Bangalore', location: { type: 'Point', coordinates: [77.5946, 12.9716] } },
      });
    expect(createRes.status).toBe(201);
    bookingId = createRes.body.data._id;
    const otp = createRes.body.data.completionOtp;
    expect(otp).toMatch(/^\d{4}$/);

    // Simulate concurrent accept race from two workers — only ONE may win
    const [r1, r2] = await Promise.all([
      request(app).patch(`/api/bookings/${bookingId}/accept`).set('Authorization', `Bearer ${workerToken}`),
      request(app).patch(`/api/bookings/${bookingId}/accept`).set('Authorization', `Bearer ${worker2Token}`),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 400]);

    const winnerToken = r1.status === 200 ? workerToken : worker2Token;

    await request(app).patch(`/api/bookings/${bookingId}/en-route`)
      .set('Authorization', `Bearer ${winnerToken}`).expect(200);
    await request(app).patch(`/api/bookings/${bookingId}/arrived`)
      .set('Authorization', `Bearer ${winnerToken}`).expect(200);
    await request(app).patch(`/api/bookings/${bookingId}/start`)
      .set('Authorization', `Bearer ${winnerToken}`).expect(200);

    // Wrong OTP must fail
    await request(app).patch(`/api/bookings/${bookingId}/complete`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ otp: '0000' })
      .expect(403);

    // Correct OTP succeeds
    const doneRes = await request(app).patch(`/api/bookings/${bookingId}/complete`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ otp });
    expect(doneRes.status).toBe(200);
    expect(doneRes.body.data.status).toBe('completed');

    // Customer submits review
    const revRes = await request(app).post('/api/reviews')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ bookingId, rating: 5, comment: 'Great work' });
    expect(revRes.status).toBe(201);
  });

  test('Admin dispute update persists status and statusHistory cleanly', async () => {
    const b2 = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        serviceId: service._id,
        scheduledAt: new Date(Date.now() + 7200000).toISOString(),
        address: { line1: '200 Indiranagar', city: 'Bangalore', location: { type: 'Point', coordinates: [77.64, 12.97] } },
      });
    const dRes = await request(app)
      .patch(`/api/admin/bookings/${b2.body.data._id}/dispute`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ note: 'Customer reported late arrival' });
    expect(dRes.status).toBe(200);
    expect(dRes.body.data.status).toBe('disputed');
    expect(dRes.body.data.statusHistory.some(h => h.status === 'disputed')).toBe(true);
  });
});
