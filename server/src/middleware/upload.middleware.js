import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import AppError from '../utils/AppError.js';

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_MIME_EXTENSIONS = {
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
  'text/plain': ['.txt'],
  'text/csv': ['.csv'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
};

export function getUploadRootDir() {
  return path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
}

const storage = multer.diskStorage({
  destination(req, _file, cb) {
    try {
      const wsDir = path.resolve(getUploadRootDir(), req.workspaceId.toString());
      fs.mkdirSync(wsDir, { recursive: true });
      cb(null, wsDir);
    } catch (err) {
      cb(err);
    }
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeName = `${crypto.randomUUID()}${ext}`;
    cb(null, safeName);
  },
});

function fileFilter(_req, file, cb) {
  const allowedExts = ALLOWED_MIME_EXTENSIONS[file.mimetype];
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!allowedExts || !allowedExts.includes(ext)) {
    return cb(
      new AppError(
        'Unsupported file type. Allowed: PNG, JPEG, WEBP, PDF, TXT, CSV, DOCX, XLSX',
        400,
        'INVALID_FILE_TYPE'
      )
    );
  }
  return cb(null, true);
}

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_SIZE_BYTES, files: 1 },
  fileFilter,
});

export function handleAttachmentUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError('File exceeds 5MB size limit', 400, 'FILE_TOO_LARGE'));
      }
      return next(new AppError(err.message, 400, 'UPLOAD_ERROR'));
    }
    return next(err);
  });
}
