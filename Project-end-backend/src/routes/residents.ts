import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth';
import { one, query, run } from '../db';
import { mapResident, RESIDENT_SELECT } from '../mappers';
import { moveIn, moveOut, moveInSchema } from '../services/residents';
import { HttpError, idParam, parse } from '../util';

const router = Router();
router.use(requireAuth('admin'));

const getResident = async (id: number) => {
  const row = await one(`${RESIDENT_SELECT} WHERE res.id = ? AND res.is_active = 1`, [id]);
  if (!row) throw new HttpError(404, 'ไม่พบผู้พักอาศัย');
  return row;
};

router.get('/', async (req, res) => {
  const where = ['res.is_active = 1'];
  const params: any[] = [];
  if (req.query.faculty) { where.push('res.faculty = ?'); params.push(String(req.query.faculty)); }
  if (req.query.q) {
    where.push('(res.name LIKE ? OR res.student_id LIKE ? OR r.room_number LIKE ?)');
    params.push(`%${req.query.q}%`, `%${req.query.q}%`, `%${req.query.q}%`);
  }
  const rows = await query(`${RESIDENT_SELECT} WHERE ${where.join(' AND ')} ORDER BY r.room_number, res.name`, params);
  res.json(rows.map(mapResident));
});

router.get('/:id', async (req, res) => {
  res.json(mapResident(await getResident(idParam(req.params.id))));
});

/** เพิ่มผู้พักใหม่เข้าห้องว่าง (ใช้ปุ่ม "เพิ่มผู้พักใหม่") */
const createSchema = moveInSchema.omit({ residentName: true }).extend({
  name: z.string().trim().min(1, 'กรุณากรอกชื่อ').max(150),
  roomNumber: z.string().trim().min(1, 'กรุณาระบุเลขห้อง'),
  studentId: z.string().trim().regex(/^[A-Za-z0-9-]{4,20}$/, 'รหัสนักศึกษาไม่ถูกต้อง'),
});
router.post('/', async (req, res) => {
  const { name, roomNumber, ...rest } = parse(createSchema, req.body);
  const room = await one('SELECT id FROM rooms WHERE room_number = ?', [roomNumber]);
  if (!room) throw new HttpError(404, `ไม่พบห้อง ${roomNumber}`);
  const id = await moveIn(room.id, { ...rest, residentName: name });
  res.status(201).json(mapResident(await getResident(id)));
});

const patchSchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  gender: z.enum(['ชาย', 'หญิง']).optional(),
  faculty: z.string().trim().max(150).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().max(150).optional(),
  emergencyContact: z.string().trim().max(255).optional(),
  checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  contractEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
router.patch('/:id', async (req, res) => {
  const id = idParam(req.params.id);
  const d = parse(patchSchema, req.body);
  await getResident(id);
  const cols: Record<string, string> = {
    name: 'name', gender: 'gender', faculty: 'faculty', phone: 'phone', email: 'email',
    emergencyContact: 'emergency_contact', checkInDate: 'check_in_date', contractEndDate: 'contract_end_date',
  };
  const sets: string[] = [];
  const params: any[] = [];
  for (const [k, col] of Object.entries(cols)) {
    const v = (d as Record<string, unknown>)[k];
    if (v !== undefined) { sets.push(`${col} = ?`); params.push(v); }
  }
  if (!sets.length) throw new HttpError(400, 'ไม่มีข้อมูลที่ต้องการแก้ไข');
  await run(`UPDATE residents SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
  res.json(mapResident(await getResident(id)));
});

/** รีเซ็ตรหัสผ่านกลับเป็นรหัสนักศึกษา (กรณีผู้พักลืมรหัส) */
router.post('/:id/reset-password', async (req, res) => {
  const row = await getResident(idParam(req.params.id));
  if (!row.student_id) throw new HttpError(400, 'ผู้พักคนนี้ไม่มีรหัสนักศึกษา');
  await run('UPDATE residents SET password_hash = ? WHERE id = ?', [await bcrypt.hash(row.student_id, 10), row.id]);
  res.json({ ok: true, message: 'รีเซ็ตรหัสผ่านเป็นรหัสนักศึกษาแล้ว' });
});

/** ย้ายออก */
router.delete('/:id', async (req, res) => {
  const row = await getResident(idParam(req.params.id));
  if (row.room_id) await moveOut(row.room_id);
  else await run('UPDATE residents SET is_active = 0 WHERE id = ?', [row.id]);
  res.json({ ok: true });
});

export default router;
