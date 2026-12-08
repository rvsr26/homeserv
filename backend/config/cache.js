const Redis = require('ioredis');
const logger = require('./logger');

let redisClient = null;

const getRedisClient = () => {
  if (!redisClient) {
    const host = process.env.REDIS_HOST || 'localhost';
    const port = parseInt(process.env.REDIS_PORT || '6379');
    const password = process.env.REDIS_PASSWORD || undefined;

    redisClient = new Redis({
      host,
      port,
      password,
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
    });

    redisClient.on('error', (err) => {
      logger.warn(`Redis Cache connection error: ${err.message}`);
    });
  }
  return redisClient;
};

/**
 * Express middleware for Redis caching of idempotent GET responses
 * @param {number} ttlSeconds - Cache TTL in seconds (default: 60)
 */
const cacheMiddleware = (ttlSeconds = 60) => async (req, res, next) => {
  if (req.method !== 'GET') return next();

  try {
    const client = getRedisClient();
    if (client.status !== 'ready' && client.status !== 'connecting') {
      await client.connect().catch(() => {});
    }
    if (client.status !== 'ready') {
      return next(); // Fail open if Redis is down
    }

    const key = `cache:${req.baseUrl || ''}${req.path}:${JSON.stringify(req.query)}`;
    const cachedData = await client.get(key);

    if (cachedData) {
      res.setHeader('X-Cache', 'HIT');
      return res.json(JSON.parse(cachedData));
    }

    res.setHeader('X-Cache', 'MISS');
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      // Store in Redis asynchronously
      if (res.statusCode >= 200 && res.statusCode < 300) {
        client.set(key, JSON.stringify(body), 'EX', ttlSeconds).catch((err) => {
          logger.warn(`Failed to set Redis cache: ${err.message}`);
        });
      }
      return originalJson(body);
    };

    next();
  } catch (err) {
    // Fail open: continue without caching if error occurs
    next();
  }
};

/**
 * Invalidate cache by key pattern
 */
const invalidateCache = async (pattern) => {
  try {
    const client = getRedisClient();
    if (client.status === 'ready') {
      const keys = await client.keys(`cache:${pattern}*`);
      if (keys.length > 0) {
        await client.del(keys);
      }
    }
  } catch (err) {
    logger.warn(`Cache invalidation error: ${err.message}`);
  }
};

module.exports = {
  getRedisClient,
  cacheMiddleware,
  invalidateCache,
};

