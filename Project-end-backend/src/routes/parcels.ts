import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth';
import { one, query, run, tx } from '../db';
import { mapParcel, PARCEL_SELECT } from '../mappers';
import { HttpError, idParam, parse } from '../util';

const router = Router();
router.use(requireAuth('admin'));

const getParcel = async (id: number) => {
  const row = await one(`${PARCEL_SELECT} WHERE p.id = ?`, [id]);
  if (!row) throw new HttpError(404, 'ไม่พบพัสดุ');
  return row;
};

router.get('/', async (req, res) => {
  const where: string[] = [];
  const params: any[] = [];
  if (req.query.status) { where.push('p.status = ?'); params.push(String(req.query.status)); }
  if (req.query.room) { where.push('r.room_number = ?'); params.push(String(req.query.room)); }
  const rows = await query(
    `${PARCEL_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY p.arrived_at DESC, p.id DESC`, params);
  res.json(rows.map(mapParcel));
});

const createSchema = z.object({
  roomNumber: z.string().trim().min(1, 'กรุณาระบุเลขห้อง'),
  trackingNumber: z.string().trim().min(1, 'กรุณากรอกเลขพัสดุ').max(100),
  carrier: z.string().trim().max(100).optional(),
});

/** รับพัสดุเข้าหอพัก + สร้างประกาศ "พัสดุมาถึง" ให้เฉพาะห้องนั้นอัตโนมัติ */
router.post('/', async (req, res) => {
  const d = parse(createSchema, req.body);
  const room = await one('SELECT id, room_number FROM rooms WHERE room_number = ?', [d.roomNumber]);
  if (!room) throw new HttpError(404, `ไม่พบห้อง ${d.roomNumber}`);
  const id = await tx(async (conn) => {
    const r = await run(
      'INSERT INTO parcels (room_id, carrier, tracking_number) VALUES (?, ?, ?)',
      [room.id, d.carrier || 'ไม่ระบุ', d.trackingNumber], conn);
    await run(
      `INSERT INTO notices (title, type, target, target_room_id, total_recipients)
       VALUES (?, 'พัสดุมาถึง', 'เฉพาะห้อง', ?, 1)`,
      [`พัสดุมาถึงหอพักแล้ว (${d.trackingNumber}) รอรับที่ห้องธุรการ ชั้น 1`, room.id], conn);
    return r.insertId;
  });
  res.status(201).json(mapParcel(await getParcel(id)));
});

router.post('/:id/pickup', async (req, res) => {
  const id = idParam(req.params.id);
  const r = await run(
    "UPDATE parcels SET status = 'picked_up', picked_up_at = NOW() WHERE id = ? AND status = 'ready_for_pickup'", [id]);
  if (!r.affectedRows) { await getParcel(id); throw new HttpError(409, 'พัสดุนี้ถูกรับไปแล้ว'); }
  res.json(mapParcel(await getParcel(id)));
});

export default router;
