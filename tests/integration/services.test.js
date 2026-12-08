const request = require('supertest');
const express = require('express');
const mongoose = require('mongoose');
const { startTestInfrastructure, stopTestInfrastructure } = require('../performance/test-infra');
const Service = require('../../backend/models/Service');
const serviceRoutes = require('../../backend/routes/services');

describe('Services API Integration Tests', () => {
  let app;
  let infra;

  beforeAll(async () => {
    infra = await startTestInfrastructure();
    process.env.REDIS_HOST = infra.redisHost;
    process.env.REDIS_PORT = infra.redisPort;
    app = express();
    app.use(express.json());
    app.get('/health', (_req, res) => res.json({ status: 'ok' }));
    app.use('/api/services', serviceRoutes);

    await Service.create([
      { name: 'AC Cleaning', slug: 'ac-cleaning', category: 'home', basePrice: 499, isActive: true },
      { name: 'Laptop Repair', slug: 'laptop-repair', category: 'tech', basePrice: 899, isActive: true },
      { name: 'Inactive Service', slug: 'inactive-svc', category: 'home', basePrice: 199, isActive: false },
    ]);
  });

  afterAll(async () => {
    await stopTestInfrastructure();
  });

  test('GET /health returns 200 and status ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('GET /api/services returns list of active services only', async () => {
    const res = await request(app).get('/api/services');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(2);
    expect(res.body.data.every(s => s.isActive)).toBe(true);
  });

  test('GET /api/services?category=tech filters by category', async () => {
    const res = await request(app).get('/api/services?category=tech');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].slug).toBe('laptop-repair');
  });

  test('GET /api/services/:slug returns single service or 404', async () => {
    const resValid = await request(app).get('/api/services/ac-cleaning');
    expect(resValid.status).toBe(200);
    expect(resValid.body.data.name).toBe('AC Cleaning');

    const resInvalid = await request(app).get('/api/services/non-existent-service');
    expect(resInvalid.status).toBe(404);
  });
});
