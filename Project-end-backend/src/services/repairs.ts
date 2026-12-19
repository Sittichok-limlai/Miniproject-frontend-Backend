import { z } from 'zod';
import { one, run } from '../db';
import { REPAIR_SELECT } from '../mappers';

export const repairCategory = z.enum([
  'ระบบประปา/ห้องน้ำ', 'ระบบไฟฟ้า/ไฟส่องสว่าง', 'เครื่องปรับอากาศ', 'เฟอร์นิเจอร์/ประตูหน้าต่าง', 'อินเทอร์เน็ต',
]);
export const repairPriority = z.enum(['ด่วนมาก', 'ปกติ', 'รอได้']);
export const entryPermissionEnum = z.enum(['owner_open', 'staff_allowed']);

const isoDateOptional = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD')
  .optional()
  .or(z.literal('').transform(() => undefined));

export const newRepairSchema = z
  .object({
    bookNo: z.string().trim().max(20).default('121'),
    contactPhone: z.string().trim().max(30).optional(),
    category: repairCategory,
    title: z.string().trim().max(200).optional(),
    description: z.string().trim().max(2000).default(''),
    items: z.array(z.string().trim().min(1).max(200)).max(5).optional(),
    priority: repairPriority.default('ปกติ'),
    preferredDate: isoDateOptional,
    preferredTime: z.string().trim().max(50).optional(),
    entryPermission: entryPermissionEnum.default('owner_open'),
  })
  .refine(
    (d) => (d.title && d.title.length > 0) || (d.items && d.items.length > 0),
    { message: 'กรุณากรอกรายการแจ้งซ่อมอย่างน้อย 1 รายการ', path: ['title'] },
  );
export type NewRepair = z.infer<typeof newRepairSchema>;

export async function createRepair(
  roomId: number,
  resident: { id: number | null; name: string; phone?: string },
  data: NewRepair,
) {
  const cleanItems = (data.items ?? []).map((x) => x.trim()).filter(Boolean).slice(0, 5);
  const title = (data.title && data.title.trim()) || cleanItems[0] || 'แจ้งซ่อมอุปกรณ์';
  const items = cleanItems.length > 0 ? cleanItems : [title];
  const contactPhone = (data.contactPhone ?? resident.phone ?? '').trim();

  const res = await run(
    `INSERT INTO repair_tickets (
       book_no, room_id, resident_id, resident_name, contact_phone, category, title, description, repair_items,
       priority, preferred_date, preferred_time, entry_permission
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.bookNo || '121',
      roomId,
      resident.id,
      resident.name,
      contactPhone,
      data.category,
      title,
      data.description,
      JSON.stringify(items),
      data.priority,
      data.preferredDate ?? null,
      data.preferredTime ?? '',
      data.entryPermission,
    ],
  );
  await run('UPDATE repair_tickets SET ticket_no = ? WHERE id = ?', [`RP-${String(res.insertId).padStart(5, '0')}`, res.insertId]);
  return (await one(`${REPAIR_SELECT} WHERE t.id = ?`, [res.insertId]))!;
}
