import { z } from 'zod';
import { one, run, tx } from '../db';
import { CHAT_CATEGORY_TH } from '../mappers';
import { HttpError } from '../util';

/** รูปที่แนบต้องมาจากการอัปโหลดผ่าน /api/uploads เท่านั้น (กันลิงก์ภายนอก) */
export const uploadUrl = z.string().regex(/^\/uploads\/[\w.-]+$/, 'ลิงก์รูปภาพไม่ถูกต้อง');

export const messageSchema = z
  .object({
    text: z.string().trim().max(2000).optional(),
    imageUrl: uploadUrl.optional(),
    category: z.enum(['repair', 'parcel', 'billing', 'general', 'key']).optional(),
  })
  .refine((v) => !!v.text || !!v.imageUrl, { message: 'ต้องมีข้อความหรือรูปภาพอย่างน้อยหนึ่งอย่าง' });

export async function ensureConversation(residentId: number): Promise<number> {
  await run('INSERT IGNORE INTO chat_conversations (resident_id) VALUES (?)', [residentId]);
  const c = await one('SELECT id FROM chat_conversations WHERE resident_id = ?', [residentId]);
  if (!c) throw new HttpError(500, 'สร้างห้องแชทไม่สำเร็จ');
  return c.id;
}

export async function addMessage(
  conversationId: number,
  sender: 'admin' | 'resident',
  senderName: string,
  body: z.infer<typeof messageSchema>,
) {
  return tx(async (conn) => {
    const res = await run(
      'INSERT INTO chat_messages (conversation_id, sender, sender_name, text, image_url, category) VALUES (?, ?, ?, ?, ?, ?)',
      [conversationId, sender, senderName, body.text ?? '', body.imageUrl ?? null, body.category ?? null],
      conn,
    );
    const preview = (body.text || '📷 ส่งรูปภาพ').slice(0, 250);
    if (sender === 'resident') {
      await run(
        `UPDATE chat_conversations SET last_message = ?, last_time = NOW(), status = 'open',
           unread_count_admin = unread_count_admin + 1, category = COALESCE(?, category)
         WHERE id = ?`,
        [preview, body.category ? CHAT_CATEGORY_TH[body.category] : null, conversationId],
        conn,
      );
    } else {
      await run(
        `UPDATE chat_conversations SET last_message = ?, last_time = NOW(),
           unread_count_resident = unread_count_resident + 1 WHERE id = ?`,
        [preview, conversationId],
        conn,
      );
    }
    return (await one('SELECT * FROM chat_messages WHERE id = ?', [res.insertId], conn))!;
  });
}
