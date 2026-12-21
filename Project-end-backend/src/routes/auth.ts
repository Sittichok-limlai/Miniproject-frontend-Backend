import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { requireAuth, signToken } from '../auth';
import { config } from '../config';
import { one, run } from '../db';
import { mapResident, RESIDENT_SELECT } from '../mappers';
import { assertStrongPassword, MAX_PASSWORD_LENGTH } from '../services/password';
import { HttpError, normalizePhone, parse } from '../util';

const router = Router();

const limiter = (limit: number, message: string) =>
  rateLimit({ windowMs: 15 * 60 * 1000, limit, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: message } });

// กันเดารหัสผ่าน: ล็อกอินได้รวมไม่เกิน 30 ครั้ง / 15 นาที ต่อ IP
const loginLimiter = limiter(config.rateLimit.login, 'พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอ 15 นาทีแล้วลองใหม่');
// ขั้นยืนยันตัวตนลืมรหัสผ่านเข้มกว่า เพราะเป็นจุดที่คนอื่นลองเดาข้อมูลได้
const verifyLimiter = limiter(config.rateLimit.resetVerify, 'ยืนยันตัวตนผิดพลาดบ่อยเกินไป กรุณารอ 15 นาทีแล้วลองใหม่');
const resetLimiter = limiter(config.rateLimit.resetSubmit, 'ทำรายการบ่อยเกินไป กรุณารอ 15 นาทีแล้วลองใหม่');

// ใช้เทียบรหัสผ่านตอนไม่พบผู้ใช้ เพื่อให้เวลาตอบสนองใกล้เคียงกัน (กันเดาชื่อผู้ใช้)
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);
const BAD_LOGIN = 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
const SUSPENDED = 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อเจ้าหน้าที่หอพัก';
const IDENTITY_MISMATCH =
  'ข้อมูลไม่ตรงกับฐานข้อมูลผู้พักอาศัย กรุณาตรวจสอบรหัสนักศึกษา เลขห้องพัก และเบอร์โทรศัพท์ให้ตรงกับใบจองหอพัก';

/** ข้อมูลที่หน้าล็อกอินแสดงได้โดยไม่ต้องล็อกอิน */
router.get('/public-info', async (_req, res) => {
  const s = (await one('SELECT dorm_name, contact_phone FROM settings WHERE id = 1'))!;
  res.json({ dormName: s.dorm_name, contactPhone: s.contact_phone });
});

// BINARY = เทียบตัวพิมพ์เล็ก-ใหญ่ตรงตัว (คอลัมน์ปกติไม่แยกตัวพิมพ์)
router.post('/admin/login', loginLimiter, async (req, res) => {
  const { username, password } = parse(
    z.object({ username: z.string().trim().min(1, 'กรุณากรอกชื่อผู้ใช้งาน'), password: z.string().min(1) }), req.body);
  const admin = await one('SELECT * FROM admins WHERE BINARY username = ?', [username]);
  const ok = await bcrypt.compare(password, admin?.password_hash ?? DUMMY_HASH);
  if (!admin || !ok) throw new HttpError(401, BAD_LOGIN);
  if (admin.account_status !== 'active') throw new HttpError(403, SUSPENDED);
  res.json({
    token: signToken({ id: admin.id, role: 'admin' }),
    admin: { id: String(admin.id), username: admin.username, displayName: admin.display_name, role: admin.role },
  });
});

router.post('/resident/login', loginLimiter, async (req, res) => {
  const { studentId, password } = parse(
    z.object({ studentId: z.string().trim().min(1, 'กรุณากรอกรหัสนักศึกษา'), password: z.string().min(1) }), req.body);
  const row = await one(`${RESIDENT_SELECT} WHERE BINARY res.student_id = ? AND res.is_active = 1`, [studentId]);
  const ok = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !row.password_hash || !ok) throw new HttpError(401, 'รหัสนักศึกษาหรือรหัสผ่านไม่ถูกต้อง');
  if (row.account_status !== 'active') throw new HttpError(403, SUSPENDED);
  res.json({ token: signToken({ id: row.id, role: 'resident' }), resident: mapResident(row) });
});

// ---------- ลืมรหัสผ่าน (ยืนยันตัวตน 3 อย่างจากใบจองหอพัก) ----------
// โทเค็นรีเซ็ตผูกกับ "รหัสผ่านปัจจุบัน" ผ่านค่า pwv พอเปลี่ยนรหัสแล้ว โทเค็นเดิมใช้ซ้ำไม่ได้
const pwVersion = (hash: string | null) =>
  crypto.createHmac('sha256', config.jwtSecret).update(hash ?? '').digest('hex').slice(0, 16);

router.post('/verify-reset-identity', verifyLimiter, async (req, res) => {
  const body = parse(
    z.object({ studentId: z.string().trim().min(1, 'กรุณากรอกรหัสนักศึกษา').max(20),
               roomNumber: z.string().trim().min(1, 'กรุณากรอกเลขห้องพัก').max(10),
               phone: z.string().max(30) }), req.body);
  const phone = normalizePhone(body.phone);
  if (!/^\d{9,10}$/.test(phone)) throw new HttpError(400, 'กรุณากรอกเบอร์โทรศัพท์ที่ลงทะเบียนไว้ให้ถูกต้อง (9-10 หลัก)');

  const row = await one(
    `SELECT res.id, res.password_hash
     FROM residents res JOIN rooms r ON r.id = res.room_id
     WHERE BINARY res.student_id = ? AND r.room_number = ?
       AND REPLACE(REPLACE(REPLACE(REPLACE(res.phone, '-', ''), ' ', ''), '(', ''), ')', '') = ?
       AND res.is_active = 1 AND res.account_status = 'active'`,
    [body.studentId, body.roomNumber, phone]);
  if (!row) throw new HttpError(404, IDENTITY_MISMATCH);

  // โทเค็นนี้ไม่มี role จึงเรียก API อื่นไม่ได้ ใช้ได้กับ /reset-password เท่านั้น
  const resetToken = jwt.sign({ purpose: 'pwd-reset', pwv: pwVersion(row.password_hash) }, config.jwtSecret,
    { subject: String(row.id), expiresIn: '10m' });
  res.json({ ok: true, resetToken });
});

router.post('/reset-password', resetLimiter, async (req, res) => {
  const { resetToken, newPassword } = parse(
    z.object({ resetToken: z.string().min(1), newPassword: z.string().min(1).max(MAX_PASSWORD_LENGTH + 100) }), req.body);

  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(resetToken, config.jwtSecret) as jwt.JwtPayload;
  } catch {
    throw new HttpError(401, 'การยืนยันตัวตนหมดอายุ (เกิน 10 นาที) กรุณายืนยันข้อมูลใหม่อีกครั้ง');
  }
  if (payload.purpose !== 'pwd-reset') throw new HttpError(401, 'โทเค็นไม่ถูกต้อง');

  const row = await one(
    "SELECT id, student_id, password_hash FROM residents WHERE id = ? AND is_active = 1 AND account_status = 'active'",
    [Number(payload.sub)]);
  if (!row || payload.pwv !== pwVersion(row.password_hash)) {
    throw new HttpError(401, 'การยืนยันตัวตนนี้ถูกใช้ไปแล้วหรือหมดอายุ กรุณายืนยันข้อมูลใหม่อีกครั้ง');
  }
  assertStrongPassword(newPassword, row.student_id ?? '');
  await run('UPDATE residents SET password_hash = ? WHERE id = ?', [await bcrypt.hash(newPassword, 10), row.id]);
  res.json({ ok: true });
});

router.post('/change-password', requireAuth('admin', 'resident'), async (req, res) => {
  const { currentPassword, newPassword } = parse(
    z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(1).max(MAX_PASSWORD_LENGTH + 100) }), req.body);
  const isAdmin = req.user!.role === 'admin';
  const row = await one(
    isAdmin ? 'SELECT id, username AS uname, password_hash FROM admins WHERE id = ?'
            : 'SELECT id, student_id AS uname, password_hash FROM residents WHERE id = ?',
    [req.user!.id]);
  if (!row || !(await bcrypt.compare(currentPassword, row.password_hash ?? DUMMY_HASH))) {
    throw new HttpError(400, 'รหัสผ่านปัจจุบันไม่ถูกต้อง');
  }
  assertStrongPassword(newPassword, row.uname ?? '');
  await run(`UPDATE ${isAdmin ? 'admins' : 'residents'} SET password_hash = ? WHERE id = ?`, [await bcrypt.hash(newPassword, 10), row.id]);
  res.json({ ok: true });
});

export default router;
