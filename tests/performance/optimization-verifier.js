const path = require('path');
const { startTestInfrastructure, stopTestInfrastructure } = require('./test-infra');

const backendPath = path.resolve(__dirname, '../../backend');
const Service = require(path.join(backendPath, 'models/Service'));
const Worker = require(path.join(backendPath, 'models/Worker'));
const Booking = require(path.join(backendPath, 'models/Booking'));
const User = require(path.join(backendPath, 'models/User'));

async function testOptimizations() {
  console.log('=== Starting Phase 7: Optimization Verification ===');
  const infra = await startTestInfrastructure();

  // 1. Seed dataset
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
    });
  }
  await Worker.insertMany(workers);

  // BEFORE Optimization: Query B without compound index
  const workerGeoBefore = await Worker.collection.find({
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [77.5946, 12.9716] },
        $maxDistance: 5000,
      },
    },
    isAvailable: true,
    isActive: true,
    approvalStatus: 'approved',
  }).limit(20).explain('executionStats');

  console.log('BEFORE Compound Index - Worker Geo Query:');
  console.log({
    executionTimeMillis: workerGeoBefore.executionStats.executionTimeMillis,
    totalDocsExamined: workerGeoBefore.executionStats.totalDocsExamined,
    totalKeysExamined: workerGeoBefore.executionStats.totalKeysExamined,
    nReturned: workerGeoBefore.executionStats.nReturned,
  });

  // Apply Compound 2dsphere index: { location: "2dsphere", isAvailable: 1, approvalStatus: 1, isActive: 1 }
  console.log('Applying compound index on Worker: { location: "2dsphere", isAvailable: 1, approvalStatus: 1, isActive: 1 }...');
  await Worker.collection.createIndex({ location: '2dsphere', isAvailable: 1, approvalStatus: 1, isActive: 1 });

  // AFTER Optimization: Query B with compound index
  const workerGeoAfter = await Worker.collection.find({
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [77.5946, 12.9716] },
        $maxDistance: 5000,
      },
    },
    isAvailable: true,
    isActive: true,
    approvalStatus: 'approved',
  }).limit(20).explain('executionStats');

  console.log('AFTER Compound Index - Worker Geo Query:');
  console.log({
    executionTimeMillis: workerGeoAfter.executionStats.executionTimeMillis,
    totalDocsExamined: workerGeoAfter.executionStats.totalDocsExamined,
    totalKeysExamined: workerGeoAfter.executionStats.totalKeysExamined,
    nReturned: workerGeoAfter.executionStats.nReturned,
  });

  await stopTestInfrastructure();

  return {
    before: {
      docsExamined: workerGeoBefore.executionStats.totalDocsExamined,
      keysExamined: workerGeoBefore.executionStats.totalKeysExamined,
      timeMs: workerGeoBefore.executionStats.executionTimeMillis,
    },
    after: {
      docsExamined: workerGeoAfter.executionStats.totalDocsExamined,
      keysExamined: workerGeoAfter.executionStats.totalKeysExamined,
      timeMs: workerGeoAfter.executionStats.executionTimeMillis,
    },
  };
}

if (require.main === module) {
  testOptimizations()
    .then((r) => {
      console.log('Optimization Test Completed:', r);
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { testOptimizations };

