import crypto from 'crypto';
import fs from 'fs';
import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { requireAuth } from '../auth';
import { config } from '../config';
import { HttpError } from '../util';

const EXT: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif',
};

fs.mkdirSync(config.uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: config.uploadDir,
    // ตั้งชื่อไฟล์เองแบบสุ่ม ไม่ใช้ชื่อจากผู้ใช้ (กัน path traversal / เดาชื่อไฟล์)
    filename: (_req, file, cb) => cb(null, crypto.randomUUID() + EXT[file.mimetype]),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    EXT[file.mimetype] ? cb(null, true) : cb(new HttpError(400, 'อัปโหลดได้เฉพาะรูปภาพ JPG, PNG, WEBP หรือ GIF')),
});

const router = Router();

/** ใช้ได้ทั้งแอดมินและผู้พัก (สลิปโอนเงิน, รูปแนบในแชท/แจ้งซ่อม) ส่งแบบ multipart/form-data ชื่อฟิลด์ "file" */
router.post('/', requireAuth('admin', 'resident'), upload.single('file'), (req, res) => {
  if (!req.file) throw new HttpError(400, 'ไม่พบไฟล์ (ต้องส่งในฟิลด์ชื่อ file)');
  res.status(201).json({ url: `/uploads/${path.basename(req.file.filename)}` });
});

export default router;
