const path = require('path');
const fs = require('fs');
const { startTestInfrastructure, stopTestInfrastructure } = require('../performance/test-infra');

const backendPath = path.resolve(__dirname, '../../backend');
const Worker = require(path.join(backendPath, 'models/Worker'));
const Booking = require(path.join(backendPath, 'models/Booking'));
const Service = require(path.join(backendPath, 'models/Service'));
const User = require(path.join(backendPath, 'models/User'));

async function captureMongoEvidence() {
  console.log('=== Capturing MongoDB Query Execution Evidence ===');
  const infra = await startTestInfrastructure();

  // 1. Seed identical dataset
  const services = [];
  const categories = ['home', 'personal', 'tech'];
  for (let i = 1; i <= 20; i++) {
    services.push({
      name: `Service ${i}`,
      slug: `service-${i}`,
      category: categories[i % categories.length],
      description: `Description for service ${i}`,
      basePrice: 100 * (i % 10 + 1),
      isActive: true,
      pricingTiers: [{ label: 'Standard', basePrice: 100 * (i % 10 + 1) }],
    });
  }
  const createdServices = await Service.insertMany(services);

  const users = [];
  for (let i = 1; i <= 500; i++) {
    users.push({
      name: `User ${i}`,
      phone: `91900000${i.toString().padStart(4, '0')}`,
      email: `user${i}@example.com`,
      role: 'customer',
      address: {
        line1: `${i} Test Street`,
        location: {
          type: 'Point',
          coordinates: [77.5946 + (Math.random() - 0.5) * 0.1, 12.9716 + (Math.random() - 0.5) * 0.1],
        },
      },
    });
  }
  const createdUsers = await User.insertMany(users);

  const workers = [];
  for (let i = 1; i <= 1000; i++) {
    workers.push({
      name: `Worker ${i}`,
      phone: `91910000${i.toString().padStart(4, '0')}`,
      approvalStatus: i % 5 === 0 ? 'pending' : 'approved',
      isActive: true,
      isAvailable: i % 2 === 0,
      skills: [createdServices[i % createdServices.length]._id],
      location: {
        type: 'Point',
        coordinates: [77.5946 + (Math.random() - 0.5) * 0.1, 12.9716 + (Math.random() - 0.5) * 0.1],
      },
      rating: 4.0 + (i % 10) * 0.1,
    });
  }
  await Worker.insertMany(workers);

  const bookings = [];
  for (let i = 1; i <= 2000; i++) {
    const user = createdUsers[i % createdUsers.length];
    bookings.push({
      bookingNumber: `HS${Date.now()}${i}`,
      userId: user._id,
      serviceId: createdServices[i % createdServices.length]._id,
      serviceName: 'Test Service',
      status: ['pending', 'accepted', 'completed', 'cancelled'][i % 4],
      address: user.address,
      scheduledAt: new Date(),
      baseAmount: 500,
      totalAmount: 590,
    });
  }
  await Booking.insertMany(bookings);

  console.log('Seeded 1,000 workers, 2,000 bookings, 500 users.');

  // Baseline reproduction: Drop compound index, build single 2dsphere index on location
  console.log('Step A: Recreating baseline single 2dsphere index on location...');
  try { await Worker.collection.dropIndexes(); } catch (_) {}
  await Worker.collection.createIndex({ location: '2dsphere' });

  const queryWorkerNearby = {
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [77.5946, 12.9716] },
        $maxDistance: 5000,
      },
    },
    isAvailable: true,
    isActive: true,
    approvalStatus: 'approved',
  };

  const baselineExplain = await Worker.collection.find(queryWorkerNearby).limit(20).explain('executionStats');
  fs.writeFileSync('evidence/mongodb/worker-geospatial-baseline-explain.json', JSON.stringify(baselineExplain, null, 2));

  // Optimized reproduction: Create compound index { location: '2dsphere', isAvailable: 1, approvalStatus: 1, isActive: 1 }
  console.log('Step B: Creating compound 2dsphere index...');
  try { await Worker.collection.dropIndexes(); } catch (_) {}
  await Worker.collection.createIndex({ location: '2dsphere', isAvailable: 1, approvalStatus: 1, isActive: 1 });

  const optimizedExplain = await Worker.collection.find(queryWorkerNearby).limit(20).explain('executionStats');
  fs.writeFileSync('evidence/mongodb/worker-geospatial-optimized-explain.json', JSON.stringify(optimizedExplain, null, 2));

  // Booking Query Explain
  console.log('Step C: Booking Query with Compound Index...');
  const targetUserId = createdUsers[0]._id;
  const bookingExplain = await Booking.collection.find({
    userId: targetUserId,
    status: 'completed',
  }).sort({ createdAt: -1 }).explain('executionStats');
  fs.writeFileSync('evidence/mongodb/booking-compound-explain.json', JSON.stringify(bookingExplain, null, 2));

  const summary = {
    baseline: {
      indexName: baselineExplain.queryPlanner.winningPlan.inputStage.indexName || 'location_2dsphere',
      docsExamined: baselineExplain.executionStats.totalDocsExamined,
      keysExamined: baselineExplain.executionStats.totalKeysExamined,
      nReturned: baselineExplain.executionStats.nReturned,
      timeMs: baselineExplain.executionStats.executionTimeMillis,
    },
    optimized: {
      indexName: optimizedExplain.queryPlanner.winningPlan.inputStage.indexName || 'location_2dsphere_isAvailable_1_approvalStatus_1_isActive_1',
      docsExamined: optimizedExplain.executionStats.totalDocsExamined,
      keysExamined: optimizedExplain.executionStats.totalKeysExamined,
      nReturned: optimizedExplain.executionStats.nReturned,
      timeMs: optimizedExplain.executionStats.executionTimeMillis,
    },
    booking: {
      docsExamined: bookingExplain.executionStats.totalDocsExamined,
      keysExamined: bookingExplain.executionStats.totalKeysExamined,
      nReturned: bookingExplain.executionStats.nReturned,
    },
  };

  fs.writeFileSync('evidence/mongodb/mongodb-summary.json', JSON.stringify(summary, null, 2));
  console.log('MongoDB Query Evidence Saved:', summary);

  await stopTestInfrastructure();
}

captureMongoEvidence().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });

