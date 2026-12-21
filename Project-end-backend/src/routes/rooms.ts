import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth';
import { one, query, run } from '../db';
import { mapRoom, ROOM_SELECT } from '../mappers';
import { moveIn, moveInSchema, releaseRoom } from '../services/residents';
import { HttpError, idParam, parse } from '../util';

const router = Router();
router.use(requireAuth('admin'));

const roomType = z.enum(['เตียงเดี่ยว (Standard)', 'เตียงคู่ (Deluxe)', 'ห้องสตูดิโอ (VIP)']);
const roomStatus = z.enum(['occupied', 'vacant', 'maintenance', 'cleaning']);

const createSchema = z.object({
  roomNumber: z.string().trim().min(1).max(10),
  floor: z.number().int().min(1).max(99),
  building: z.string().trim().min(1).max(20).optional(),
  type: roomType,
  price: z.number().min(0),
  airConditioner: z.boolean().optional(),
});
const patchSchema = z.object({
  status: roomStatus.optional(),
  type: roomType.optional(),
  price: z.number().min(0).optional(),
  floor: z.number().int().min(1).max(99).optional(),
  building: z.string().trim().min(1).max(20).optional(),
  airConditioner: z.boolean().optional(),
});

const getRoom = async (id: number) => {
  const row = await one(`${ROOM_SELECT} WHERE r.id = ?`, [id]);
  if (!row) throw new HttpError(404, 'ไม่พบห้องพัก');
  return row;
};

router.get('/', async (req, res) => {
  const where: string[] = [];
  const params: any[] = [];
  if (req.query.floor) { where.push('r.floor = ?'); params.push(Number(req.query.floor)); }
  if (req.query.status) { where.push('r.status = ?'); params.push(String(req.query.status)); }
  if (req.query.q) {
    where.push('(r.room_number LIKE ? OR res.name LIKE ?)');
    params.push(`%${req.query.q}%`, `%${req.query.q}%`);
  }
  const rows = await query(`${ROOM_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY r.room_number`, params);
  res.json(rows.map(mapRoom));
});

router.get('/:id', async (req, res) => {
  res.json(mapRoom(await getRoom(idParam(req.params.id))));
});

router.post('/', async (req, res) => {
  const d = parse(createSchema, req.body);
  const r = await run(
    'INSERT INTO rooms (room_number, floor, building, type, price, air_conditioner) VALUES (?, ?, ?, ?, ?, ?)',
    [d.roomNumber, d.floor, d.building ?? 'A', d.type, d.price, d.airConditioner ? 1 : 0],
  );
  res.status(201).json(mapRoom(await getRoom(r.insertId)));
});

router.patch('/:id', async (req, res) => {
  const id = idParam(req.params.id);
  const d = parse(patchSchema, req.body);
  const room = await getRoom(id);

  if (d.status) {
    if (room.resident_id && d.status !== 'occupied') {
      throw new HttpError(409, `ห้อง ${room.room_number} ยังมีผู้พักอาศัย ต้องทำรายการย้ายออกก่อน`);
    }
    if (!room.resident_id && d.status === 'occupied') {
      throw new HttpError(409, 'ต้องเพิ่มผู้พักอาศัยเข้าห้องก่อน ระบบจะเปลี่ยนสถานะเป็น "มีผู้พักอาศัย" ให้เอง');
    }
  }
  const sets: string[] = [];
  const params: any[] = [];
  const add = (col: string, v: unknown) => { if (v !== undefined) { sets.push(`${col} = ?`); params.push(v); } };
  add('status', d.status); add('type', d.type); add('price', d.price);
  add('floor', d.floor); add('building', d.building);
  add('air_conditioner', d.airConditioner === undefined ? undefined : d.airConditioner ? 1 : 0);
  if (!sets.length) throw new HttpError(400, 'ไม่มีข้อมูลที่ต้องการแก้ไข');
  await run(`UPDATE rooms SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
  res.json(mapRoom(await getRoom(id)));
});

/** เพิ่มผู้พักเข้าห้องว่าง (ตรงกับ onAssignResident ของ RoomsView) */
router.post('/:id/assign', async (req, res) => {
  const id = idParam(req.params.id);
  await moveIn(id, parse(moveInSchema, req.body));
  res.status(201).json(mapRoom(await getRoom(id)));
});

/**
 * ทำให้ห้องว่าง (ผู้พักย้ายออกถ้ามี) ค่าเริ่มต้นสถานะห้อง = 'vacant' ตามที่หน้าห้องพักเรียกใช้
 * ส่ง { "status": "cleaning" } ถ้าต้องการให้ห้องเป็น "รอทำความสะอาด" หลังย้ายออก
 */
router.post('/:id/vacate', async (req, res) => {
  const id = idParam(req.params.id);
  const { status } = parse(z.object({ status: z.enum(['vacant', 'cleaning']).optional() }), req.body ?? {});
  await releaseRoom(id, status ?? 'vacant');
  res.json(mapRoom(await getRoom(id)));
});

export default router;
