// API ฝั่งผู้พักอาศัย: ทุกเส้นทางเห็นเฉพาะข้อมูลของ "ตัวเอง" (ดึงจาก token ไม่รับ id จากผู้ใช้)
import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth';
import { one, query, run } from '../db';
import {
  BILL_SELECT, BOOKING_SELECT, CONV_SELECT, mapBill, mapBooking, mapConversation, mapMessage, mapNotice, mapParcel, mapRepair,
  mapResident, mapRoom, NOTICE_SELECT, PARCEL_SELECT, REPAIR_SELECT, RESIDENT_SELECT, ROOM_SELECT,
} from '../mappers';
import { createBooking, newBookingSchema } from '../services/bookings';
import { addMessage, ensureConversation, messageSchema, uploadUrl } from '../services/chat';
import { createRepair, newRepairSchema } from '../services/repairs';
import { HttpError, idParam, parse } from '../util';

const router = Router();
router.use(requireAuth('resident'));

// โหลดผู้พักจาก token และต้องยังพักอยู่ (is_active) ไม่เช่นนั้นถือว่าหมดสิทธิ์
router.use(async (req: Request, res: Response, next: NextFunction) => {
  const me = await one(`${RESIDENT_SELECT} WHERE res.id = ? AND res.is_active = 1`, [req.user!.id]);
  if (!me) throw new HttpError(401, 'บัญชีนี้ไม่ได้ใช้งานแล้ว');
  if (me.account_status !== 'active') throw new HttpError(403, 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อเจ้าหน้าที่หอพัก');
  res.locals.me = me;
  next();
});
const me = (res: Response) => res.locals.me as Record<string, any>;
const needRoom = (m: Record<string, any>) => {
  if (!m.room_id) throw new HttpError(409, 'ยังไม่ได้ระบุห้องพักของคุณ');
  return m.room_id as number;
};

router.get('/', (_req, res) => { res.json(mapResident(me(res))); });

/** ข้อมูลสำหรับหน้าชำระเงิน (PromptPay) และอัตราค่าบริการ */
router.get('/info', async (_req, res) => {
  const s = (await one('SELECT * FROM settings WHERE id = 1'))!;
  res.json({
    dormName: s.dorm_name, promptPayId: s.promptpay_id, contactPhone: s.contact_phone,
    elecRate: s.elec_rate, waterRate: s.water_rate, commonFee: s.common_fee,
  });
});

// ---------- บิล ----------
router.get('/bills', async (_req, res) => {
  const rows = await query(`${BILL_SELECT} WHERE b.resident_id = ? ORDER BY b.id DESC`, [me(res).id]);
  res.json(rows.map(mapBill));
});

/** ส่งสลิป: slipUrl ต้องได้จาก POST /api/uploads ก่อน */
router.post('/bills/:id/slip', async (req, res) => {
  const id = idParam(req.params.id);
  const { slipUrl } = parse(z.object({ slipUrl: uploadUrl }), req.body);
  const r = await run(
    `UPDATE bills SET status = 'pending_verification', slip_url = ?, paid_at = NOW()
     WHERE id = ? AND resident_id = ? AND status IN ('unpaid', 'overdue')`,
    [slipUrl, id, me(res).id],
  );
  if (!r.affectedRows) {
    const b = await one('SELECT status FROM bills WHERE id = ? AND resident_id = ?', [id, me(res).id]);
    if (!b) throw new HttpError(404, 'ไม่พบบิล');
    throw new HttpError(409, 'บิลนี้ชำระแล้วหรืออยู่ระหว่างรอตรวจสอบสลิป');
  }
  res.json(mapBill((await one(`${BILL_SELECT} WHERE b.id = ?`, [id]))!));
});

// ---------- แจ้งซ่อม ----------
router.get('/repairs', async (_req, res) => {
  const rows = await query(`${REPAIR_SELECT} WHERE t.resident_id = ? ORDER BY t.id DESC`, [me(res).id]);
  res.json(rows.map(mapRepair));
});

router.post('/repairs', async (req, res) => {
  const m = me(res);
  const row = await createRepair(needRoom(m), { id: m.id, name: m.name, phone: m.phone }, parse(newRepairSchema, req.body));
  res.status(201).json(mapRepair(row));
});

router.post('/repairs/:id/cancel', async (req, res) => {
  const id = idParam(req.params.id);
  const r = await run(
    "UPDATE repair_tickets SET status = 'cancelled' WHERE id = ? AND resident_id = ? AND status = 'pending'",
    [id, me(res).id],
  );
  if (!r.affectedRows) throw new HttpError(409, 'ยกเลิกได้เฉพาะใบแจ้งซ่อมของคุณที่ยังรอดำเนินการ');
  res.json(mapRepair((await one(`${REPAIR_SELECT} WHERE t.id = ?`, [id]))!));
});

// ---------- พัสดุ ----------
router.get('/parcels', async (_req, res) => {
  const rows = await query(`${PARCEL_SELECT} WHERE p.room_id = ? ORDER BY p.arrived_at DESC, p.id DESC`, [needRoom(me(res))]);
  res.json(rows.map(mapParcel));
});

// ---------- ประกาศ ----------
/** ประกาศที่ส่งถึงผู้พักคนนี้ พร้อมสถานะ isRead (อ่านแล้วหรือยัง) */
router.get('/notices', async (_req, res) => {
  const rows = await query(
    `SELECT n.*, (SELECT COUNT(*) FROM notice_reads x WHERE x.notice_id = n.id) AS read_count,
            (nr.resident_id IS NOT NULL) AS is_read
     FROM notices n
     LEFT JOIN notice_reads nr ON nr.notice_id = n.id AND nr.resident_id = ?
     WHERE n.target IN ('ทั้งหมด', 'ชั้น 1-4') OR (n.target = 'เฉพาะห้อง' AND n.target_room_id = ?)
     ORDER BY n.sent_at DESC, n.id DESC`,
    [me(res).id, me(res).room_id ?? 0],
  );
  res.json(rows.map(mapNotice));
});

/** ตั้งว่าอ่านแล้ว: ทำได้เฉพาะประกาศที่ส่งถึงผู้พักคนนี้จริงเท่านั้น */
router.post('/notices/:id/read', async (req, res) => {
  const id = idParam(req.params.id);
  const visible = await one(
    `SELECT id FROM notices WHERE id = ?
       AND (target IN ('ทั้งหมด', 'ชั้น 1-4') OR (target = 'เฉพาะห้อง' AND target_room_id = ?))`,
    [id, me(res).room_id ?? 0]);
  if (!visible) throw new HttpError(404, 'ไม่พบประกาศ');
  await run('INSERT IGNORE INTO notice_reads (notice_id, resident_id) VALUES (?, ?)', [id, me(res).id]);
  res.json({ ok: true });
});

// ---------- แชทกับเจ้าหน้าที่ ----------
const convOf = async (residentId: number) => (await one(`${CONV_SELECT} WHERE c.id = ?`, [await ensureConversation(residentId)]))!;

/** เปิดหน้าแชท: ได้ห้องแชท + ข้อความทั้งหมด และตั้งข้อความจากเจ้าหน้าที่เป็น "อ่านแล้ว" */
router.get('/chat', async (_req, res) => {
  const m = me(res);
  const conv = await convOf(m.id);
  await run("UPDATE chat_messages SET is_read = 1 WHERE conversation_id = ? AND sender = 'admin' AND is_read = 0", [conv.id]);
  await run('UPDATE chat_conversations SET unread_count_resident = 0 WHERE id = ?', [conv.id]);
  const rows = await query('SELECT * FROM chat_messages WHERE conversation_id = ? ORDER BY id', [conv.id]);
  res.json({
    conversation: mapConversation({ ...conv, unread_count_resident: 0 }),
    messages: rows.map((x) => mapMessage(x, m.room_number ?? '')),
  });
});

router.post('/chat/messages', async (req, res) => {
  const m = me(res);
  const conv = await convOf(m.id);
  const msg = await addMessage(conv.id, 'resident', m.name, parse(messageSchema, req.body));
  res.status(201).json(mapMessage(msg, m.room_number ?? ''));
});

// ---------- จองหอพัก (ใบจองหอพักนักศึกษา มทร.ธัญบุรี) ----------
router.get('/available-rooms', async (_req, res) => {
  const rows = await query(`${ROOM_SELECT} WHERE r.status = 'vacant' AND r.air_conditioner = 1 ORDER BY r.room_number`);
  res.json(rows.map(mapRoom));
});

router.get('/bookings', async (_req, res) => {
  const m = me(res);
  const rows = await query(
    `${BOOKING_SELECT} WHERE b.resident_id = ? OR (b.student_id <> '' AND b.student_id = ?) ORDER BY b.id DESC`,
    [m.id, m.student_id ?? ''],
  );
  res.json(rows.map(mapBooking));
});

router.post('/bookings', async (req, res) => {
  const m = me(res);
  const row = await createBooking(m.id, m.student_id ?? '', parse(newBookingSchema, req.body));
  res.status(201).json(mapBooking(row));
});

export default router;
