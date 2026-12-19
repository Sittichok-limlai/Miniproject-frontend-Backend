import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth';
import { one, query, run } from '../db';
import { BILL_SELECT, mapBill } from '../mappers';
import { HttpError, idParam, parse } from '../util';

const router = Router();
router.use(requireAuth('admin'));

const getBill = async (id: number) => {
  const row = await one(`${BILL_SELECT} WHERE b.id = ?`, [id]);
  if (!row) throw new HttpError(404, 'ไม่พบบิล');
  return row;
};
const round2 = (n: number) => Math.round(n * 100) / 100;

router.get('/', async (req, res) => {
  const where: string[] = [];
  const params: any[] = [];
  if (req.query.month) { where.push('b.bill_month = ?'); params.push(String(req.query.month)); }
  if (req.query.status) { where.push('b.status = ?'); params.push(String(req.query.status)); }
  if (req.query.q) {
    where.push('(r.room_number LIKE ? OR b.resident_name LIKE ?)');
    params.push(`%${req.query.q}%`, `%${req.query.q}%`);
  }
  const rows = await query(
    `${BILL_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY b.id DESC`, params);
  res.json(rows.map(mapBill));
});

const money = z.number().min(0);
const createSchema = z.object({
  roomNumber: z.string().trim().min(1, 'กรุณากรอกเลขห้อง'),
  residentName: z.string().trim().max(150).optional(),
  month: z.string().trim().min(1).max(30),
  rentAmount: money.optional(), // ไม่ส่ง = ใช้ราคาห้อง
  waterPrev: money.default(0),
  waterCurr: money.default(0),
  elecPrev: money.default(0),
  elecCurr: money.default(0),
  commonFee: money.optional(), // ไม่ส่ง = ใช้ค่าส่วนกลางจากหน้าตั้งค่า
});

/** สร้างบิล: เซิร์ฟเวอร์คำนวณยอดเองจากเลขมิเตอร์และอัตราในหน้าตั้งค่า (ไม่เชื่อยอดจากเบราว์เซอร์) */
router.post('/', async (req, res) => {
  const d = parse(createSchema, req.body);
  const room = await one('SELECT id, room_number, price FROM rooms WHERE room_number = ?', [d.roomNumber]);
  if (!room) throw new HttpError(404, `ไม่พบห้อง ${d.roomNumber}`);
  if (d.waterCurr < d.waterPrev) throw new HttpError(400, 'เลขมิเตอร์น้ำครั้งนี้ต้องไม่น้อยกว่าครั้งก่อน');
  if (d.elecCurr < d.elecPrev) throw new HttpError(400, 'เลขมิเตอร์ไฟครั้งนี้ต้องไม่น้อยกว่าครั้งก่อน');
  if (await one('SELECT id FROM bills WHERE room_id = ? AND bill_month = ?', [room.id, d.month])) {
    throw new HttpError(409, `ห้อง ${room.room_number} มีบิลรอบ ${d.month} อยู่แล้ว`);
  }

  const resident = await one('SELECT id, name FROM residents WHERE room_id = ? AND is_active = 1', [room.id]);
  const name = resident?.name ?? d.residentName;
  if (!name) throw new HttpError(400, 'ห้องนี้ไม่มีผู้พักอาศัย กรุณาระบุชื่อผู้พัก');

  const st = (await one('SELECT * FROM settings WHERE id = 1'))!;
  const rent = d.rentAmount ?? room.price;
  const common = d.commonFee ?? st.common_fee;
  const waterTotal = round2((d.waterCurr - d.waterPrev) * st.water_rate);
  const elecTotal = round2((d.elecCurr - d.elecPrev) * st.elec_rate);
  const grand = round2(rent + waterTotal + elecTotal + common);

  const r = await run(
    `INSERT INTO bills (room_id, resident_id, resident_name, bill_month, rent_amount,
       water_prev, water_curr, water_unit_rate, water_total, elec_prev, elec_curr, elec_unit_rate, elec_total,
       common_fee, grand_total)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [room.id, resident?.id ?? null, name, d.month, rent, d.waterPrev, d.waterCurr, st.water_rate, waterTotal,
     d.elecPrev, d.elecCurr, st.elec_rate, elecTotal, common, grand],
  );
  res.status(201).json(mapBill(await getBill(r.insertId)));
});

/** อนุมัติสลิป -> ชำระแล้ว (คงเวลาที่ผู้พักโอนไว้) */
router.post('/:id/approve', async (req, res) => {
  const id = idParam(req.params.id);
  const r = await run(
    "UPDATE bills SET status = 'paid', paid_at = COALESCE(paid_at, NOW()) WHERE id = ? AND status = 'pending_verification'",
    [id],
  );
  if (!r.affectedRows) {
    const b = await getBill(id);
    throw new HttpError(409, `บิลนี้อยู่ในสถานะ ${b.status} ไม่ใช่รอตรวจสอบสลิป`);
  }
  res.json(mapBill(await getBill(id)));
});

/** ปฏิเสธสลิป -> กลับเป็นยังไม่ชำระ ให้ผู้พักอัปโหลดใหม่ */
router.post('/:id/reject', async (req, res) => {
  const id = idParam(req.params.id);
  const r = await run(
    "UPDATE bills SET status = 'unpaid', slip_url = NULL, paid_at = NULL WHERE id = ? AND status = 'pending_verification'",
    [id],
  );
  if (!r.affectedRows) {
    const b = await getBill(id);
    throw new HttpError(409, `บิลนี้อยู่ในสถานะ ${b.status} ไม่ใช่รอตรวจสอบสลิป`);
  }
  res.json(mapBill(await getBill(id)));
});

/** ตั้งสถานะเอง เช่น ทำเครื่องหมาย "เกินกำหนด" หรือรับเงินสดหน้าเคาน์เตอร์ */
router.patch('/:id/status', async (req, res) => {
  const id = idParam(req.params.id);
  const { status } = parse(z.object({ status: z.enum(['paid', 'unpaid', 'overdue']) }), req.body);
  await getBill(id);
  await run(
    `UPDATE bills SET status = ?, paid_at = CASE WHEN ? = 'paid' THEN COALESCE(paid_at, NOW()) ELSE NULL END,
       slip_url = CASE WHEN ? = 'paid' THEN slip_url ELSE NULL END WHERE id = ?`,
    [status, status, status, id],
  );
  res.json(mapBill(await getBill(id)));
});

export default router;
