const multer = require('multer');

// Local fallback multer uploader when Cloudinary credentials are not configured
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

module.exports = { upload };
