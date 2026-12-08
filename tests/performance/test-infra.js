const path = require('path');
const { MongoMemoryServer } = require(path.resolve(__dirname, '../../backend/node_modules/mongodb-memory-server'));
const { RedisMemoryServer } = require(path.resolve(__dirname, '../../backend/node_modules/redis-memory-server'));
const mongoose = require(path.resolve(__dirname, '../../backend/node_modules/mongoose'));
const IORedis = require(path.resolve(__dirname, '../../backend/node_modules/ioredis'));

let mongoServer;
let redisServer;
let redisClient;

async function startTestInfrastructure() {
  // Start isolated Mongo Memory Server (using cached 4.4 binary)
  mongoServer = await MongoMemoryServer.create({
    binary: { version: '4.4.18' },
  });
  const mongoUri = mongoServer.getUri();
  await mongoose.connect(mongoUri);

  // Start isolated Redis Memory Server
  redisServer = new RedisMemoryServer();
  const redisHost = await redisServer.getHost();
  const redisPort = await redisServer.getPort();
  redisClient = new IORedis({ host: redisHost, port: redisPort, maxRetriesPerRequest: null });

  return {
    mongoUri,
    redisHost,
    redisPort,
    redisClient,
    mongoServer,
    redisServer,
  };
}

async function stopTestInfrastructure() {
  if (redisClient) {
    try { await redisClient.quit(); } catch (_) {}
  }
  if (redisServer) {
    try { await redisServer.stop(); } catch (_) {}
  }
  if (mongoose.connection.readyState !== 0) {
    try { await mongoose.disconnect(); } catch (_) {}
  }
  if (mongoServer) {
    try { await mongoServer.stop(); } catch (_) {}
  }
}

module.exports = {
  startTestInfrastructure,
  stopTestInfrastructure,
};
