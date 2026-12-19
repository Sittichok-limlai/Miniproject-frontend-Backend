import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth';
import { one, query, run } from '../db';
import { BOOKING_SELECT, mapBooking } from '../mappers';
import { createBooking, newBookingSchema } from '../services/bookings';
import { HttpError, idParam, parse } from '../util';

const router = Router();
router.use(requireAuth('admin'));

const getBooking = async (id: number) => {
  const row = await one(`${BOOKING_SELECT} WHERE b.id = ?`, [id]);
  if (!row) throw new HttpError(404, 'ไม่พบใบจองหอพัก');
  return row;
};

router.get('/', async (req, res) => {
  const where: string[] = [];
  const params: any[] = [];
  if (req.query.status) { where.push('b.status = ?'); params.push(String(req.query.status)); }
  if (req.query.q) {
    where.push('(b.booking_no LIKE ? OR b.first_name LIKE ? OR b.last_name LIKE ? OR b.student_id LIKE ? OR b.phone LIKE ?)');
    const like = `%${req.query.q}%`;
    params.push(like, like, like, like, like);
  }
  const rows = await query(`${BOOKING_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY b.id DESC`, params);
  res.json(rows.map(mapBooking));
});

/** เจ้าหน้าที่บันทึกใบจองแทนนักศึกษา */
router.post('/', async (req, res) => {
  const d = parse(newBookingSchema, req.body);
  const row = await createBooking(null, d.studentId, d);
  res.status(201).json(mapBooking(row));
});

/** อนุมัติ / ลงนามผู้รับจอง พร้อมจัดห้องพัก (ถ้ามีเลขห้อง) */
router.post('/:id/approve', async (req, res) => {
  const id = idParam(req.params.id);
  const { assignedRoomNumber, adminNote } = parse(
    z.object({
      assignedRoomNumber: z.string().trim().max(10).optional(),
      adminNote: z.string().trim().max(255).optional(),
    }),
    req.body ?? {},
  );
  const existing = await getBooking(id);
  if (existing.status !== 'pending') {
    throw new HttpError(409, 'ใบจองนี้ได้รับการพิจารณาไปแล้ว');
  }

  let roomId: number | null = null;
  const targetRoomNo = assignedRoomNumber || existing.preferred_room_number || (existing.is_renewal ? existing.previous_room_number : '');
  if (targetRoomNo) {
    const rm = await one('SELECT id FROM rooms WHERE room_number = ?', [targetRoomNo]);
    if (!rm) throw new HttpError(404, `ไม่พบห้อง ${targetRoomNo}`);
    roomId = rm.id;
  }

  const adm = await one('SELECT display_name FROM admins WHERE id = ?', [req.user!.id]);
  await run(
    `UPDATE dorm_bookings
     SET status = 'approved',
         assigned_room_id = ?,
         received_by = ?,
         received_at = NOW(),
         admin_note = COALESCE(?, admin_note)
     WHERE id = ?`,
    [roomId, adm?.display_name ?? 'เจ้าหน้าที่หอพัก', adminNote ?? null, id],
  );
  res.json(mapBooking(await getBooking(id)));
});

router.post('/:id/reject', async (req, res) => {
  const id = idParam(req.params.id);
  const { adminNote } = parse(
    z.object({ adminNote: z.string().trim().max(255).optional() }),
    req.body ?? {},
  );
  const existing = await getBooking(id);
  if (existing.status !== 'pending') {
    throw new HttpError(409, 'ใบจองนี้ได้รับการพิจารณาไปแล้ว');
  }
  const adm = await one('SELECT display_name FROM admins WHERE id = ?', [req.user!.id]);
  await run(
    `UPDATE dorm_bookings
     SET status = 'rejected',
         received_by = ?,
         received_at = NOW(),
         admin_note = COALESCE(?, 'ไม่ผ่านเงื่อนไขการจอง')
     WHERE id = ?`,
    [adm?.display_name ?? 'เจ้าหน้าที่หอพัก', adminNote ?? null, id],
  );
  res.json(mapBooking(await getBooking(id)));
});

export default router;
