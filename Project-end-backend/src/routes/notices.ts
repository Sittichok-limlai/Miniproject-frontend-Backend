import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth';
import { one, query, run } from '../db';
import { mapNotice, NOTICE_SELECT } from '../mappers';
import { HttpError, parse } from '../util';

const router = Router();
router.use(requireAuth('admin'));

router.get('/', async (_req, res) => {
  const rows = await query(`${NOTICE_SELECT} ORDER BY n.sent_at DESC, n.id DESC`);
  res.json(rows.map(mapNotice));
});

const schema = z.object({
  title: z.string().trim().min(1, 'กรุณากรอกหัวข้อประกาศ').max(255),
  message: z.string().trim().max(5000).optional(),
  type: z.enum(['แจ้งเตือนบิล', 'ประกาศซ่อมบำรุง', 'ทั่วไป']).default('ทั่วไป'),
  target: z.enum(['ทั้งหมด', 'เฉพาะห้อง', 'ชั้น 1-4']).default('ทั้งหมด'),
  roomNumber: z.string().trim().optional(), // จำเป็นเมื่อ target = 'เฉพาะห้อง'
});

/**
 * บันทึกประกาศลงฐานข้อมูล ผู้พักจะเห็นในหน้า "ประกาศ & ระเบียบหอพัก"
 * หมายเหตุ: ยังไม่ได้ส่งเข้า LINE จริง (ต้องใช้ LINE Messaging API token เพิ่มเติม)
 */
router.post('/broadcast', async (req, res) => {
  const d = parse(schema, req.body);
  let roomId: number | null = null;
  let total: number;
  if (d.target === 'เฉพาะห้อง') {
    if (!d.roomNumber) throw new HttpError(400, 'กรุณาระบุเลขห้อง');
    const room = await one('SELECT id FROM rooms WHERE room_number = ?', [d.roomNumber]);
    if (!room) throw new HttpError(404, `ไม่พบห้อง ${d.roomNumber}`);
    roomId = room.id;
    total = 1;
  } else {
    total = (await one('SELECT COUNT(*) AS c FROM residents WHERE is_active = 1 AND room_id IS NOT NULL'))!.c;
  }
  const r = await run(
    'INSERT INTO notices (title, message, type, target, target_room_id, total_recipients) VALUES (?, ?, ?, ?, ?, ?)',
    [d.title, d.message ?? null, d.type, d.target, roomId, total]);
  res.status(201).json(mapNotice((await one(`${NOTICE_SELECT} WHERE n.id = ?`, [r.insertId]))!));
});

export default router;
