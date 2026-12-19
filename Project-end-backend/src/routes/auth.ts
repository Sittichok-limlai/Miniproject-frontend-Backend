import bcrypt from 'bcryptjs';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { requireAuth, signToken } from '../auth';
import { one, run } from '../db';
import { mapResident, RESIDENT_SELECT } from '../mappers';
import { HttpError, parse } from '../util';

const router = Router();

// กันเดารหัสผ่าน: ล็อกอินผิดได้รวมไม่เกิน 30 ครั้ง / 15 นาที ต่อ IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอ 15 นาทีแล้วลองใหม่' },
});

// ใช้เทียบรหัสผ่านตอนไม่พบผู้ใช้ เพื่อให้เวลาตอบสนองใกล้เคียงกัน (กันเดาชื่อผู้ใช้)
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);
const BAD_LOGIN = 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';

/** ข้อมูลที่หน้าล็อกอินแสดงได้โดยไม่ต้องล็อกอิน */
router.get('/public-info', async (_req, res) => {
  const s = (await one('SELECT dorm_name, contact_phone FROM settings WHERE id = 1'))!;
  res.json({ dormName: s.dorm_name, contactPhone: s.contact_phone });
});

router.post('/admin/login', loginLimiter, async (req, res) => {
  const { username, password } = parse(z.object({ username: z.string().trim().min(1, 'กรุณากรอกชื่อผู้ใช้งาน'), password: z.string().min(1) }), req.body);
  const admin = await one('SELECT * FROM admins WHERE username = ?', [username]);
  const ok = await bcrypt.compare(password, admin?.password_hash ?? DUMMY_HASH);
  if (!admin || !ok) throw new HttpError(401, BAD_LOGIN);
  res.json({
    token: signToken({ id: admin.id, role: 'admin' }),
    admin: { id: String(admin.id), username: admin.username, displayName: admin.display_name },
  });
});

router.post('/resident/login', loginLimiter, async (req, res) => {
  const { studentId, password } = parse(z.object({ studentId: z.string().trim().min(1, 'กรุณากรอกรหัสนักศึกษา'), password: z.string().min(1) }), req.body);
  const row = await one(`${RESIDENT_SELECT} WHERE res.student_id = ? AND res.is_active = 1`, [studentId]);
  const ok = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !row.password_hash || !ok) throw new HttpError(401, 'รหัสนักศึกษาหรือรหัสผ่านไม่ถูกต้อง');
  res.json({ token: signToken({ id: row.id, role: 'resident' }), resident: mapResident(row) });
});

router.post('/change-password', requireAuth('admin', 'resident'), async (req, res) => {
  const { currentPassword, newPassword } = parse(
    z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8, 'รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร').max(72) }),
    req.body,
  );
  const table = req.user!.role === 'admin' ? 'admins' : 'residents';
  const row = await one(`SELECT id, password_hash FROM ${table} WHERE id = ?`, [req.user!.id]);
  if (!row || !(await bcrypt.compare(currentPassword, row.password_hash ?? DUMMY_HASH))) {
    throw new HttpError(400, 'รหัสผ่านปัจจุบันไม่ถูกต้อง');
  }
  await run(`UPDATE ${table} SET password_hash = ? WHERE id = ?`, [await bcrypt.hash(newPassword, 10), row.id]);
  res.json({ ok: true });
});

export default router;
