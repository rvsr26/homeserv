import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 10 },
    { duration: '10s', target: 25 },
    { duration: '10s', target: 50 },
    { duration: '5s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000';

export default function () {
  // 1. Health check endpoint
  let res = http.get(`${BASE_URL}/health`);
  check(res, {
    'health status 200': (r) => r.status === 200,
  });

  // 2. Services list endpoint (Read-heavy)
  res = http.get(`${BASE_URL}/api/services`);
  check(res, {
    'services status 200': (r) => r.status === 200,
  });

  // 3. Featured services
  res = http.get(`${BASE_URL}/api/services?featured=true`);
  check(res, {
    'featured services status 200': (r) => r.status === 200,
  });

  // 4. Category filter
  res = http.get(`${BASE_URL}/api/services?category=home`);
  check(res, {
    'category services status 200': (r) => r.status === 200,
  });

  sleep(0.5);
}

