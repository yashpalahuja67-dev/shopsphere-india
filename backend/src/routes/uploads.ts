import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { HttpError } from '../middleware/errorHandler';
import {
  getPresignedUploadUrl,
  isAllowedImageType,
  uploadObjectToS3,
} from '../services/s3';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB
  fileFilter: (_req, file, cb) => {
    if (!isAllowedImageType(file.mimetype)) {
      cb(new HttpError(400, 'Only JPEG, PNG, WebP, GIF, and AVIF images are allowed'));
      return;
    }
    cb(null, true);
  },
});

const presignSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(3).max(100),
  folder: z.enum(['products', 'categories', 'banners']).optional().default('products'),
});

router.post(
  '/presign',
  requireAuth,
  requireAdmin,
  validateBody(presignSchema),
  async (req, res, next) => {
    try {
      const { fileName, contentType, folder } = req.body as z.infer<typeof presignSchema>;
      if (!isAllowedImageType(contentType)) {
        throw new HttpError(400, 'Unsupported image content type');
      }
      const data = await getPresignedUploadUrl({ fileName, contentType, folder });
      res.json(data);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/direct',
  requireAuth,
  requireAdmin,
  upload.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        throw new HttpError(400, 'No image file provided (expected field "file")');
      }
      const folder = req.body?.folder === 'categories' || req.body?.folder === 'banners'
        ? req.body.folder
        : 'products';

      const result = await uploadObjectToS3({
        buffer: req.file.buffer,
        contentType: req.file.mimetype,
        originalName: req.file.originalname,
        folder,
      });

      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
