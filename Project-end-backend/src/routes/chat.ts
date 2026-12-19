import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../auth';
import { one, query, run } from '../db';
import { CONV_SELECT, mapConversation, mapMessage } from '../mappers';
import { addMessage, messageSchema } from '../services/chat';
import { HttpError, idParam, parse } from '../util';

const router = Router();
router.use(requireAuth('admin'));

const getConv = async (id: number) => {
  const row = await one(`${CONV_SELECT} WHERE c.id = ?`, [id]);
  if (!row) throw new HttpError(404, 'ไม่พบห้องแชท');
  return row;
};

router.get('/conversations', async (req, res) => {
  const where = ["c.last_message <> ''"]; // ซ่อนห้องแชทที่ยังไม่มีข้อความ
  const params: any[] = [];
  if (req.query.category) { where.push('c.category = ?'); params.push(String(req.query.category)); }
  if (req.query.status) { where.push('c.status = ?'); params.push(String(req.query.status)); }
  const rows = await query(`${CONV_SELECT} WHERE ${where.join(' AND ')} ORDER BY c.last_time DESC`, params);
  res.json(rows.map(mapConversation));
});

/** เปิดดูแชท: ส่งข้อความทั้งหมด และตั้งข้อความจากผู้พักเป็น "อ่านแล้ว" */
router.get('/conversations/:id/messages', async (req, res) => {
  const id = idParam(req.params.id);
  const conv = await getConv(id);
  await run("UPDATE chat_messages SET is_read = 1 WHERE conversation_id = ? AND sender = 'resident' AND is_read = 0", [id]);
  await run('UPDATE chat_conversations SET unread_count_admin = 0 WHERE id = ?', [id]);
  const rows = await query('SELECT * FROM chat_messages WHERE conversation_id = ? ORDER BY id', [id]);
  res.json(rows.map((m) => mapMessage(m, conv.room_number ?? '')));
});

router.post('/conversations/:id/messages', async (req, res) => {
  const id = idParam(req.params.id);
  const conv = await getConv(id);
  const admin = await one('SELECT display_name FROM admins WHERE id = ?', [req.user!.id]);
  const msg = await addMessage(id, 'admin', admin?.display_name ?? 'เจ้าหน้าที่', parse(messageSchema, req.body));
  res.status(201).json(mapMessage(msg, conv.room_number ?? ''));
});

const patchSchema = z.object({
  status: z.enum(['open', 'resolved']).optional(),
  category: z.enum(['แจ้งซ่อม', 'พัสดุ', 'การเงิน', 'กุญแจ/การเข้าห้อง', 'ทั่วไป']).optional(),
});
router.patch('/conversations/:id', async (req, res) => {
  const id = idParam(req.params.id);
  const d = parse(patchSchema, req.body);
  await getConv(id);
  if (!d.status && !d.category) throw new HttpError(400, 'ไม่มีข้อมูลที่ต้องการแก้ไข');
  await run('UPDATE chat_conversations SET status = COALESCE(?, status), category = COALESCE(?, category) WHERE id = ?',
    [d.status ?? null, d.category ?? null, id]);
  res.json(mapConversation(await getConv(id)));
});

export default router;
