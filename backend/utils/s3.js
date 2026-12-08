const multer = require('multer');

/**
 * Local memory storage fallback when AWS S3 is not configured.
 */
const multerS3Storage = (_folder) => multer.memoryStorage();

module.exports = { multerS3Storage };
