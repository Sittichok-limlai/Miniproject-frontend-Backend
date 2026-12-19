import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth';
import { one, query, run } from '../db';
import { mapRepair, REPAIR_SELECT } from '../mappers';
import { createRepair, newRepairSchema } from '../services/repairs';
import { HttpError, idParam, parse } from '../util';

const router = Router();
router.use(requireAuth('admin'));

const getTicket = async (id: number) => {
  const row = await one(`${REPAIR_SELECT} WHERE t.id = ?`, [id]);
  if (!row) throw new HttpError(404, 'ไม่พบใบแจ้งซ่อม');
  return row;
};

router.get('/', async (req, res) => {
  const where: string[] = [];
  const params: any[] = [];
  if (req.query.status) { where.push('t.status = ?'); params.push(String(req.query.status)); }
  if (req.query.q) {
    where.push('(r.room_number LIKE ? OR t.title LIKE ? OR t.technician LIKE ? OR t.ticket_no LIKE ?)');
    params.push(`%${req.query.q}%`, `%${req.query.q}%`, `%${req.query.q}%`, `%${req.query.q}%`);
  }
  const rows = await query(
    `${REPAIR_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY t.reported_at DESC, t.id DESC`, params);
  res.json(rows.map(mapRepair));
});

/** เจ้าหน้าที่เปิดใบแจ้งซ่อมแทนผู้พัก */
router.post('/', async (req, res) => {
  const { roomNumber, ...data } = parse(newRepairSchema.extend({ roomNumber: z.string().trim().min(1) }), req.body);
  const room = await one('SELECT id FROM rooms WHERE room_number = ?', [roomNumber]);
  if (!room) throw new HttpError(404, `ไม่พบห้อง ${roomNumber}`);
  const resident = await one('SELECT id, name, phone FROM residents WHERE room_id = ? AND is_active = 1', [room.id]);
  const row = await createRepair(room.id, { id: resident?.id ?? null, name: resident?.name ?? 'เจ้าหน้าที่', phone: resident?.phone }, data);
  res.status(201).json(mapRepair(row));
});

router.patch('/:id/status', async (req, res) => {
  const id = idParam(req.params.id);
  const { status } = parse(z.object({ status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']) }), req.body);
  await getTicket(id);
  const adm = await one('SELECT display_name FROM admins WHERE id = ?', [req.user!.id]);
  await run(
    `UPDATE repair_tickets
     SET status = ?,
         completed_at = CASE WHEN ? = 'completed' THEN NOW() ELSE NULL END,
         repair_result = CASE WHEN ? = 'completed' THEN 'completed' ELSE repair_result END,
         repair_visit_date = CASE WHEN ? = 'completed' AND repair_visit_date IS NULL THEN CURDATE() ELSE repair_visit_date END,
         received_by = COALESCE(received_by, ?)
     WHERE id = ?`,
    [status, status, status, status, adm?.display_name ?? null, id],
  );
  res.json(mapRepair(await getTicket(id)));
});

/** มอบหมายช่าง: ถ้ายังเป็น "รอดำเนินการ" จะเปลี่ยนเป็น "กำลังดำเนินการ" และลงชื่อผู้รับแจ้งอัตโนมัติ */
router.patch('/:id/technician', async (req, res) => {
  const id = idParam(req.params.id);
  const { technician } = parse(z.object({ technician: z.string().trim().min(1).max(150) }), req.body);
  await getTicket(id);
  const adm = await one('SELECT display_name FROM admins WHERE id = ?', [req.user!.id]);
  await run(
    `UPDATE repair_tickets
     SET technician = ?,
         received_by = COALESCE(received_by, ?),
         status = CASE WHEN status = 'pending' THEN 'in_progress' ELSE status END
     WHERE id = ?`,
    [technician, adm?.display_name ?? null, id],
  );
  res.json(mapRepair(await getTicket(id)));
});

/** ส่วนที่ 4 ตามใบแจ้งซ่อม มทร.ธัญบุรี: รายงานผลการเข้าซ่อมห้องพักนักศึกษา */
const reportSchema = z.object({
  repairVisitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD').optional(),
  repairResult: z.enum(['completed', 'incomplete']),
  incompleteReason: z.string().trim().max(100).optional(),
  technician: z.string().trim().max(150).optional(),
});

router.patch('/:id/report', async (req, res) => {
  const id = idParam(req.params.id);
  const d = parse(reportSchema, req.body);
  if (d.repairResult === 'incomplete' && !d.incompleteReason) {
    throw new HttpError(400, 'กรุณาระบุสาเหตุที่ไม่เรียบร้อย');
  }
  await getTicket(id);
  const adm = await one('SELECT display_name FROM admins WHERE id = ?', [req.user!.id]);
  const nextStatus = d.repairResult === 'completed' ? 'completed' : 'in_progress';
  await run(
    `UPDATE repair_tickets
     SET repair_visit_date = COALESCE(?, CURDATE()),
         repair_result = ?,
         incomplete_reason = ?,
         technician = COALESCE(?, technician),
         received_by = COALESCE(received_by, ?),
         status = ?,
         completed_at = CASE WHEN ? = 'completed' THEN NOW() ELSE NULL END
     WHERE id = ?`,
    [
      d.repairVisitDate ?? null,
      d.repairResult,
      d.repairResult === 'incomplete' ? d.incompleteReason ?? null : null,
      d.technician || null,
      adm?.display_name ?? null,
      nextStatus,
      nextStatus,
      id,
    ],
  );
  res.json(mapRepair(await getTicket(id)));
});

export default router;
