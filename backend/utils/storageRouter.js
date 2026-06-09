/**
 * Smart Storage Router — decides where to store files based on type.
 *
 * Strategy:
 *   - Images (avatars, service photos) → Cloudinary (CDN delivery, image transforms)
 *   - Sensitive docs (Aadhaar, license) → S3 (private, AES-256 encrypted)
 *   - Invoices / exports            → S3 (standard lifecycle)
 *   - App logs                      → Local → S3 (rotated daily)
 */

const multer = require('multer');
const { upload: cloudinaryUpload } = require('./cloudinary');
const { multerS3Storage } = require('./s3');

const FILE_TYPE_STRATEGIES = {
  // Public CDN delivery — Cloudinary
  avatar: { storage: 'cloudinary', folder: 'homeserv/avatars', maxSizeMB: 5 },
  service_image: { storage: 'cloudinary', folder: 'homeserv/services', maxSizeMB: 10 },

  // Private encrypted storage — S3
  document: { storage: 's3', folder: 'documents/worker-ids', maxSizeMB: 20 },
  invoice: { storage: 's3', folder: 'invoices', maxSizeMB: 5 },
  export: { storage: 's3', folder: 'exports', maxSizeMB: 100 },
};

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_DOC_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

/**
 * Returns a configured multer instance for the given file type.
 */
const getUploader = (fileType, fieldName = 'file') => {
  const strategy = FILE_TYPE_STRATEGIES[fileType];
  if (!strategy) throw new Error(`Unknown file type strategy: ${fileType}`);

  const allowedTypes = ['document', 'invoice', 'export'].includes(fileType)
    ? ALLOWED_DOC_TYPES
    : ALLOWED_IMAGE_TYPES;

  const fileFilter = (req, file, cb) => {
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type. Allowed: ${allowedTypes.join(', ')}`), false);
    }
  };

  if (strategy.storage === 'cloudinary') {
    // Use Cloudinary multer storage (already configured)
    return cloudinaryUpload.single(fieldName);
  }

  // S3 storage
  const storage = multerS3Storage(strategy.folder);
  return multer({
    storage,
    fileFilter,
    limits: { fileSize: strategy.maxSizeMB * 1024 * 1024 },
  }).single(fieldName);
};

module.exports = { getUploader, FILE_TYPE_STRATEGIES };



// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement

// Update: optimization and refinement