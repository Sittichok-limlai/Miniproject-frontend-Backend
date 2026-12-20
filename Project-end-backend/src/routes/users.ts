// จัดการบัญชีผู้ใช้ (หน้า "จัดการบัญชีผู้ใช้" ของแอดมิน)
// รวมตาราง admins + residents เป็น SystemUser เดียว โดยใช้ id รูปแบบ  admin-<เลข>  และ  res-<เลข>
import bcrypt from 'bcryptjs';
import { Request, Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth';
import { one, query, run, tx } from '../db';
import { RESIDENT_SELECT } from '../mappers';
import { assertAdminSetPassword } from '../services/password';
import { moveIn, releaseRoom } from '../services/residents';
import { dateOnly, HttpError, parse } from '../util';

const router = Router();
router.use(requireAuth('admin'));

type Ref = { kind: 'admin' | 'res'; id: number };
const parseRef = (raw: unknown): Ref => {
  const m = /^(admin|res)-(\d+)$/.exec(String(raw));
  if (!m) throw new HttpError(400, 'รหัสบัญชีไม่ถูกต้อง');
  return { kind: m[1] as Ref['kind'], id: Number(m[2]) };
};

const mapAdminUser = (a: Record<string, any>) => ({
  id: `admin-${a.id}`, username: a.username, fullName: a.display_name, role: a.role,
  phone: a.phone, email: a.email, status: a.account_status, createdAt: dateOnly(a.created_at),
});
const mapResidentUser = (r: Record<string, any>) => ({
  id: `res-${r.id}`, username: r.student_id ?? '', fullName: r.name, role: 'resident' as const,
  roomNumber: r.room_number ?? undefined, faculty: r.faculty || undefined, gender: r.gender ?? undefined,
  phone: r.phone, email: r.email, emergencyContact: r.emergency_contact || undefined,
  status: r.account_status, createdAt: dateOnly(r.created_at),
});

const getAdmin = async (id: number) => {
  const row = await one('SELECT * FROM admins WHERE id = ?', [id]);
  if (!row) throw new HttpError(404, 'ไม่พบบัญชีผู้ใช้');
  return row;
};
const getResident = async (id: number) => {
  const row = await one(`${RESIDENT_SELECT} WHERE res.id = ? AND res.is_active = 1`, [id]);
  if (!row) throw new HttpError(404, 'ไม่พบบัญชีผู้ใช้');
  return row;
};

// ---------- สิทธิ์ ----------
const isSuper = (req: Request) => req.user!.adminRole === 'superadmin';
const needSuper = (req: Request) => {
  if (!isSuper(req)) throw new HttpError(403, 'เฉพาะผู้ดูแลระบบสูงสุดเท่านั้นที่จัดการบัญชีผู้ดูแลได้');
};
/** ต้องเหลือ superadmin ที่ใช้งานอยู่อย่างน้อย 1 คน (ไม่นับบัญชีที่กำลังจะถูกแก้) */
async function assertAnotherSuperadmin(excludeId: number) {
  const r = await one("SELECT COUNT(*) AS c FROM admins WHERE role = 'superadmin' AND account_status = 'active' AND id <> ?", [excludeId]);
  if (Number(r!.c) < 1) throw new HttpError(409, 'ต้องมีผู้ดูแลระบบสูงสุดที่ใช้งานอยู่อย่างน้อย 1 คน');
}

/** username/รหัสนักศึกษาต้องไม่ซ้ำกันข้ามทั้งสองตาราง (ไม่งั้นล็อกอินจะสับสนว่าเป็นใคร) */
async function findTaken(username: string, exclude?: Ref): Promise<'admin' | 'resident' | 'resident-moved-out' | null> {
  const a = await one('SELECT id FROM admins WHERE username = ?', [username]);
  if (a && !(exclude?.kind === 'admin' && exclude.id === a.id)) return 'admin';
  const r = await one('SELECT id, is_active FROM residents WHERE student_id = ?', [username]);
  if (r && !(exclude?.kind === 'res' && exclude.id === r.id)) return r.is_active ? 'resident' : 'resident-moved-out';
  return null;
}
const dupMsg = (u: string) => `รหัส/Username "${u}" มีอยู่ในระบบแล้ว`;
const STUDENT_ID = /^[A-Za-z0-9-]{4,20}$/;
const STUDENT_ID_MSG = 'รหัสนักศึกษาต้องเป็นตัวอักษรหรือตัวเลข 4-20 ตัว';

const fields = {
  username: z.string().trim().min(3).max(50),
  fullName: z.string().trim().min(1).max(150),
  role: z.enum(['resident', 'admin', 'superadmin']),
  roomNumber: z.string().trim().max(10),
  faculty: z.string().trim().max(150),
  gender: z.enum(['ชาย', 'หญิง']),
  phone: z.string().trim().max(30),
  email: z.string().trim().max(150),
  emergencyContact: z.string().trim().max(255),
  status: z.enum(['active', 'inactive']),
};

// ---------- รายการ ----------
router.get('/', async (_req, res) => {
  const admins = await query("SELECT * FROM admins ORDER BY FIELD(role, 'superadmin', 'admin'), id");
  const residents = await query(`${RESIDENT_SELECT} WHERE res.is_active = 1 ORDER BY r.room_number, res.name`);
  res.json([...admins.map(mapAdminUser), ...residents.map(mapResidentUser)]);
});

// ---------- สร้างบัญชี ----------
const createSchema = z.object({
  username: fields.username, password: z.string(), fullName: fields.fullName, role: fields.role,
  roomNumber: fields.roomNumber.optional(), faculty: fields.faculty.optional(), gender: fields.gender.optional(),
  phone: fields.phone.optional(), email: fields.email.optional(), emergencyContact: fields.emergencyContact.optional(),
  status: fields.status.optional(),
});

router.post('/', async (req, res) => {
  const d = parse(createSchema, req.body);
  assertAdminSetPassword(d.password);
  const status = d.status ?? 'active';
  const taken = await findTaken(d.username);
  if (taken === 'admin' || taken === 'resident') throw new HttpError(409, dupMsg(d.username));

  if (d.role !== 'resident') {
    needSuper(req);
    if (taken) throw new HttpError(409, dupMsg(d.username));
    const r = await run(
      'INSERT INTO admins (username, password_hash, display_name, role, phone, email, account_status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [d.username, await bcrypt.hash(d.password, 10), d.fullName, d.role, d.phone ?? '', d.email ?? '', status]);
    res.status(201).json(mapAdminUser(await getAdmin(r.insertId)));
    return;
  }

  if (!STUDENT_ID.test(d.username)) throw new HttpError(400, STUDENT_ID_MSG);
  let residentId: number;
  if (d.roomNumber) {
    const room = await one('SELECT id FROM rooms WHERE room_number = ?', [d.roomNumber]);
    if (!room) throw new HttpError(404, `ไม่พบห้อง ${d.roomNumber}`);
    // moveIn ตรวจเองว่าห้องว่าง และใช้ซ้ำบัญชีเดิมได้ถ้าเป็นผู้พักที่ย้ายออกไปแล้ว
    residentId = await moveIn(room.id, {
      residentName: d.fullName, studentId: d.username, password: d.password, gender: d.gender,
      faculty: d.faculty, phone: d.phone, email: d.email, emergencyContact: d.emergencyContact,
    });
  } else {
    if (taken === 'resident-moved-out') {
      throw new HttpError(409, `รหัส "${d.username}" เคยลงทะเบียนไว้แล้ว (ย้ายออก) กรุณาเลือกห้องว่างเพื่อเปิดบัญชีอีกครั้ง`);
    }
    const r = await run(
      `INSERT INTO residents (student_id, password_hash, name, gender, faculty, room_id, phone, email, emergency_contact, check_in_date)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, CURDATE())`,
      [d.username, await bcrypt.hash(d.password, 10), d.fullName, d.gender ?? null, d.faculty ?? '', d.phone ?? '', d.email ?? '', d.emergencyContact ?? '']);
    residentId = r.insertId;
  }
  await run('UPDATE residents SET account_status = ? WHERE id = ?', [status, residentId]);
  res.status(201).json(mapResidentUser(await getResident(residentId)));
});

// ---------- แก้ไขบัญชี ----------
const patchSchema = z.object({
  username: fields.username.optional(), password: z.string().optional(), fullName: fields.fullName.optional(),
  role: fields.role.optional(), roomNumber: fields.roomNumber.optional(), faculty: fields.faculty.optional(),
  gender: fields.gender.optional(), phone: fields.phone.optional(), email: fields.email.optional(),
  emergencyContact: fields.emergencyContact.optional(), status: fields.status.optional(),
});

function buildSet(pairs: [string, unknown][]) {
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const [col, v] of pairs) if (v !== undefined) { sets.push(`${col} = ?`); params.push(v); }
  return { sets, params };
}

async function changeRoom(residentId: number, currentRoomId: number | null, newRoomNumber: string) {
  await tx(async (conn) => {
    const target = await one('SELECT id, status FROM rooms WHERE room_number = ? FOR UPDATE', [newRoomNumber], conn);
    if (!target) throw new HttpError(404, `ไม่พบห้อง ${newRoomNumber}`);
    const busy = await one('SELECT id FROM residents WHERE room_id = ? AND is_active = 1', [target.id], conn);
    if (target.status !== 'vacant' || busy) throw new HttpError(409, `ห้อง ${newRoomNumber} ไม่ว่าง`);
    if (currentRoomId) await run("UPDATE rooms SET status = 'cleaning' WHERE id = ?", [currentRoomId], conn);
    await run('UPDATE residents SET room_id = ? WHERE id = ?', [target.id, residentId], conn);
    await run("UPDATE rooms SET status = 'occupied' WHERE id = ?", [target.id], conn);
  });
}

router.patch('/:id', async (req, res) => {
  const ref = parseRef(req.params.id);
  const d = parse(patchSchema, req.body);
  if (d.password) assertAdminSetPassword(d.password);
  const hash = d.password ? await bcrypt.hash(d.password, 10) : undefined;

  if (ref.kind === 'admin') {
    const row = await getAdmin(ref.id);
    const self = row.id === req.user!.id;
    if (!isSuper(req)) {
      if (!self) needSuper(req);
      if ((d.role !== undefined && d.role !== row.role) || (d.status !== undefined && d.status !== row.account_status)) {
        throw new HttpError(403, 'เฉพาะผู้ดูแลระบบสูงสุดเท่านั้นที่เปลี่ยนบทบาทหรือสถานะได้');
      }
    }
    if (d.role === 'resident') throw new HttpError(400, 'ไม่รองรับการเปลี่ยนบัญชีผู้ดูแลเป็นผู้พักอาศัย');
    const demote = row.role === 'superadmin' && d.role !== undefined && d.role !== 'superadmin';
    const suspend = row.role === 'superadmin' && d.status === 'inactive';
    if (demote || suspend) await assertAnotherSuperadmin(row.id);
    if (d.status === 'inactive' && self) throw new HttpError(409, 'ไม่สามารถระงับบัญชีของตัวเองได้');
    if (d.username !== undefined && d.username !== row.username && (await findTaken(d.username, ref))) {
      throw new HttpError(409, dupMsg(d.username));
    }
    const { sets, params } = buildSet([
      ['username', d.username], ['display_name', d.fullName], ['role', d.role], ['phone', d.phone],
      ['email', d.email], ['account_status', d.status], ['password_hash', hash]]);
    if (sets.length) await run(`UPDATE admins SET ${sets.join(', ')} WHERE id = ?`, [...params, row.id]);
    res.json(mapAdminUser(await getAdmin(row.id)));
    return;
  }

  const row = await getResident(ref.id);
  if (d.role !== undefined && d.role !== 'resident') throw new HttpError(400, 'ไม่รองรับการเปลี่ยนบัญชีผู้พักอาศัยเป็นผู้ดูแล');
  if (d.username !== undefined && d.username !== row.student_id) {
    if (!STUDENT_ID.test(d.username)) throw new HttpError(400, STUDENT_ID_MSG);
    if (await findTaken(d.username, ref)) throw new HttpError(409, dupMsg(d.username));
  }
  if (d.roomNumber && d.roomNumber !== row.room_number) await changeRoom(row.id, row.room_id, d.roomNumber);
  const { sets, params } = buildSet([
    ['student_id', d.username], ['name', d.fullName], ['gender', d.gender], ['faculty', d.faculty], ['phone', d.phone],
    ['email', d.email], ['emergency_contact', d.emergencyContact], ['account_status', d.status], ['password_hash', hash]]);
  if (sets.length) await run(`UPDATE residents SET ${sets.join(', ')} WHERE id = ?`, [...params, row.id]);
  res.json(mapResidentUser(await getResident(row.id)));
});

// ---------- ระงับ / เปิดใช้งาน ----------
router.patch('/:id/status', async (req, res) => {
  const ref = parseRef(req.params.id);
  const { status } = parse(z.object({ status: fields.status }), req.body);
  if (ref.kind === 'admin') {
    needSuper(req);
    const row = await getAdmin(ref.id);
    if (status === 'inactive') {
      if (row.id === req.user!.id) throw new HttpError(409, 'ไม่สามารถระงับบัญชีของตัวเองได้');
      if (row.role === 'superadmin') await assertAnotherSuperadmin(row.id);
    }
    await run('UPDATE admins SET account_status = ? WHERE id = ?', [status, row.id]);
    res.json(mapAdminUser(await getAdmin(row.id)));
    return;
  }
  const row = await getResident(ref.id);
  await run('UPDATE residents SET account_status = ? WHERE id = ?', [status, row.id]);
  res.json(mapResidentUser(await getResident(row.id)));
});

// ---------- รีเซ็ตรหัสผ่านโดยแอดมิน ----------
router.post('/:id/reset-password', async (req, res) => {
  const ref = parseRef(req.params.id);
  const { newPassword } = parse(z.object({ newPassword: z.string().optional() }), req.body ?? {});
  if (ref.kind === 'admin') {
    needSuper(req);
    if (!newPassword) throw new HttpError(400, 'กรุณาระบุรหัสผ่านใหม่สำหรับบัญชีผู้ดูแล');
    assertAdminSetPassword(newPassword);
    const row = await getAdmin(ref.id);
    await run('UPDATE admins SET password_hash = ? WHERE id = ?', [await bcrypt.hash(newPassword, 10), row.id]);
    res.json({ ok: true });
    return;
  }
  const row = await getResident(ref.id);
  const pw = newPassword || row.student_id; // ไม่ระบุ = กลับเป็นรหัสนักศึกษา
  if (!pw) throw new HttpError(400, 'ผู้พักคนนี้ไม่มีรหัสนักศึกษา กรุณาระบุรหัสผ่านใหม่');
  assertAdminSetPassword(pw);
  await run('UPDATE residents SET password_hash = ? WHERE id = ?', [await bcrypt.hash(pw, 10), row.id]);
  res.json({ ok: true });
});

// ---------- ลบบัญชี ----------
router.delete('/:id', async (req, res) => {
  const ref = parseRef(req.params.id);
  if (ref.kind === 'admin') {
    needSuper(req);
    const row = await getAdmin(ref.id);
    if (row.id === req.user!.id) throw new HttpError(409, 'ไม่สามารถลบบัญชีของตัวเองได้');
    if (row.role === 'superadmin') await assertAnotherSuperadmin(row.id);
    await run('DELETE FROM admins WHERE id = ?', [row.id]);
  } else {
    // ผู้พัก: ไม่ลบจริง (เก็บประวัติบิล/แจ้งซ่อม) แต่ปิดบัญชีและย้ายออกจากห้อง
    const row = await getResident(ref.id);
    if (row.room_id) await releaseRoom(row.room_id, 'cleaning');
    else await run('UPDATE residents SET is_active = 0 WHERE id = ?', [row.id]);
  }
  res.json({ ok: true });
});

export default router;
