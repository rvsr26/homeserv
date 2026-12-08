const path = require('path');
const { startTestInfrastructure, stopTestInfrastructure } = require('./test-infra');

const backendPath = path.resolve(__dirname, '../../backend');
const Service = require(path.join(backendPath, 'models/Service'));
const Worker = require(path.join(backendPath, 'models/Worker'));
const Booking = require(path.join(backendPath, 'models/Booking'));
const User = require(path.join(backendPath, 'models/User'));

async function runDatabaseBenchmark() {
  console.log('=== Starting Phase 3: MongoDB Query Benchmarking ===');
  const infra = await startTestInfrastructure();

  // 1. Seed benchmark dataset
  console.log('Seeding dataset: 20 services, 1,000 workers, 2,000 bookings, 500 users...');
  
  const services = [];
  const categories = ['home', 'personal', 'education', 'logistics', 'tech', 'emergency'];
  for (let i = 1; i <= 20; i++) {
    services.push({
      name: `Service ${i}`,
      slug: `service-${i}`,
      category: categories[i % categories.length],
      description: `Description for service ${i}`,
      basePrice: 100 * (i % 10 + 1),
      isActive: true,
      isFeatured: i % 3 === 0,
      pricingTiers: [{ label: 'Standard', basePrice: 100 * (i % 10 + 1) }],
    });
  }
  const createdServices = await Service.insertMany(services);

  const users = [];
  for (let i = 1; i <= 500; i++) {
    users.push({
      name: `Customer ${i}`,
      phone: `91900000${i.toString().padStart(4, '0')}`,
      email: `customer${i}@example.com`,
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
      email: `worker${i}@example.com`,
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
  const createdWorkers = await Worker.insertMany(workers);

  const bookings = [];
  const statuses = ['pending', 'accepted', 'completed', 'cancelled'];
  for (let i = 1; i <= 2000; i++) {
    const user = createdUsers[i % createdUsers.length];
    const worker = createdWorkers[i % createdWorkers.length];
    const service = createdServices[i % createdServices.length];
    bookings.push({
      bookingNumber: `HS${Date.now()}${i}`,
      userId: user._id,
      workerId: worker._id,
      serviceId: service._id,
      serviceName: service.name,
      status: statuses[i % statuses.length],
      address: user.address,
      scheduledAt: new Date(Date.now() - (i % 30) * 86400000),
      baseAmount: service.basePrice,
      totalAmount: service.basePrice * 1.18,
    });
  }
  await Booking.insertMany(bookings);

  console.log('Dataset seeded successfully.');

  // Benchmarking queries with explain("executionStats")
  
  // Test A: Services Lookup & In-RAM Sort vs Index Sort
  console.log('Query A: Service.find({ isActive: true, category: "home" }).sort({ sortOrder: 1, name: 1 })');
  const serviceStatsBaseline = await Service.collection.find(
    { isActive: true, category: 'home' }
  ).sort({ sortOrder: 1, name: 1 }).explain('executionStats');

  // Test B: Geospatial Nearby Worker Search
  console.log('Query B: Worker Geospatial $nearSphere (Radius: 5000m)');
  const workerGeoBaseline = await Worker.collection.find({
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

  // Test C: User Bookings Lookup by userId + status
  console.log('Query C: Booking lookup for User with status="completed"');
  const targetUserId = createdUsers[0]._id;
  const bookingStatsBaseline = await Booking.collection.find({
    userId: targetUserId,
    status: 'completed',
  }).sort({ createdAt: -1 }).explain('executionStats');

  const baselineResults = {
    serviceQuery: {
      executionTimeMillis: serviceStatsBaseline.executionStats.executionTimeMillis,
      totalDocsExamined: serviceStatsBaseline.executionStats.totalDocsExamined,
      totalKeysExamined: serviceStatsBaseline.executionStats.totalKeysExamined,
      nReturned: serviceStatsBaseline.executionStats.nReturned,
      winningPlanStage: serviceStatsBaseline.queryPlanner.winningPlan.stage,
    },
    geoWorkerQuery: {
      executionTimeMillis: workerGeoBaseline.executionStats.executionTimeMillis,
      totalDocsExamined: workerGeoBaseline.executionStats.totalDocsExamined,
      totalKeysExamined: workerGeoBaseline.executionStats.totalKeysExamined,
      nReturned: workerGeoBaseline.executionStats.nReturned,
      winningPlanStage: workerGeoBaseline.queryPlanner.winningPlan.stage,
    },
    bookingQuery: {
      executionTimeMillis: bookingStatsBaseline.executionStats.executionTimeMillis,
      totalDocsExamined: bookingStatsBaseline.executionStats.totalDocsExamined,
      totalKeysExamined: bookingStatsBaseline.executionStats.totalKeysExamined,
      nReturned: bookingStatsBaseline.executionStats.nReturned,
      winningPlanStage: bookingStatsBaseline.queryPlanner.winningPlan.stage,
    },
  };

  console.log('Database Benchmark Baseline Metrics:', JSON.stringify(baselineResults, null, 2));

  await stopTestInfrastructure();
  return baselineResults;
}

if (require.main === module) {
  runDatabaseBenchmark().then(() => process.exit(0)).catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { runDatabaseBenchmark };

