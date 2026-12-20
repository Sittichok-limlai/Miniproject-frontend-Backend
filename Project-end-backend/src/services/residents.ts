import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { one, run, tx } from '../db';
import { HttpError, todayISO } from '../util';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD');

export const moveInSchema = z.object({
  residentName: z.string().trim().min(1, 'กรุณากรอกชื่อผู้พักอาศัย').max(150),
  studentId: z.string().trim().regex(/^[A-Za-z0-9-]{4,20}$/, 'รหัสนักศึกษาไม่ถูกต้อง').optional(),
  gender: z.enum(['ชาย', 'หญิง']).optional(),
  faculty: z.string().trim().max(150).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().max(150).optional(),
  emergencyContact: z.string().trim().max(255).optional(),
  checkInDate: isoDate.optional(),
  contractEndDate: isoDate.optional(),
  password: z.string().min(6).max(72).optional(), // ถ้าไม่ส่ง รหัสเริ่มต้น = รหัสนักศึกษา
});
export type MoveInInput = z.infer<typeof moveInSchema>;

/** เพิ่มผู้พักเข้าห้องว่าง: ถ้ามี studentId รหัสผ่านเริ่มต้น = รหัสนักศึกษา (ให้ผู้พักเปลี่ยนเองภายหลัง) */
export async function moveIn(roomId: number, input: MoveInInput): Promise<number> {
  return tx(async (conn) => {
    const room = await one('SELECT id, room_number, status FROM rooms WHERE id = ? FOR UPDATE', [roomId], conn);
    if (!room) throw new HttpError(404, 'ไม่พบห้องพัก');
    if (room.status !== 'vacant') throw new HttpError(409, `ห้อง ${room.room_number} ไม่ใช่ห้องว่าง จึงเพิ่มผู้พักไม่ได้`);
    if (await one('SELECT id FROM residents WHERE room_id = ? AND is_active = 1', [roomId], conn)) {
      throw new HttpError(409, `ห้อง ${room.room_number} มีผู้พักอาศัยอยู่แล้ว`);
    }

    const checkIn = input.checkInDate ?? todayISO();
    const existing = input.studentId
      ? await one('SELECT id, room_id, is_active FROM residents WHERE student_id = ? FOR UPDATE', [input.studentId], conn)
      : undefined;

    let residentId: number;
    if (existing) {
      if (existing.is_active && existing.room_id) throw new HttpError(409, 'นักศึกษารหัสนี้พักอยู่ห้องอื่นแล้ว');
      await run(
        `UPDATE residents SET room_id = ?, is_active = 1, name = ?, check_in_date = ?,
           gender = COALESCE(?, gender), faculty = COALESCE(?, faculty), phone = COALESCE(?, phone),
           email = COALESCE(?, email), emergency_contact = COALESCE(?, emergency_contact),
           contract_end_date = ?
         WHERE id = ?`,
        [roomId, input.residentName, checkIn, input.gender ?? null, input.faculty ?? null, input.phone ?? null,
         input.email ?? null, input.emergencyContact ?? null, input.contractEndDate ?? null, existing.id],
        conn,
      );
      if (input.password) {
        await run('UPDATE residents SET password_hash = ? WHERE id = ?', [await bcrypt.hash(input.password, 10), existing.id], conn);
      }
      residentId = existing.id;
    } else {
      const hash = input.password ? await bcrypt.hash(input.password, 10) : input.studentId ? await bcrypt.hash(input.studentId, 10) : null;
      const res = await run(
        `INSERT INTO residents (student_id, password_hash, name, gender, faculty, room_id, phone, email,
           check_in_date, contract_end_date, emergency_contact)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [input.studentId ?? null, hash, input.residentName, input.gender ?? null, input.faculty ?? '', roomId,
         input.phone ?? '', input.email ?? '', checkIn, input.contractEndDate ?? null, input.emergencyContact ?? ''],
        conn,
      );
      residentId = res.insertId;
    }
    await run("UPDATE rooms SET status = 'occupied' WHERE id = ?", [roomId], conn);
    return residentId;
  });
}

/** ผู้พักย้ายออก: ปิดการใช้งานบัญชี (เก็บประวัติบิล/แจ้งซ่อมไว้) และตั้งห้องเป็น 'รอทำความสะอาด' */
export async function moveOut(roomId: number): Promise<void> {
  await tx(async (conn) => {
    const room = await one('SELECT id FROM rooms WHERE id = ? FOR UPDATE', [roomId], conn);
    if (!room) throw new HttpError(404, 'ไม่พบห้องพัก');
    const resident = await one('SELECT id FROM residents WHERE room_id = ? AND is_active = 1', [roomId], conn);
    if (!resident) throw new HttpError(409, 'ห้องนี้ไม่มีผู้พักอาศัย');
    await run('UPDATE residents SET room_id = NULL, is_active = 0 WHERE id = ?', [resident.id], conn);
    await run("UPDATE rooms SET status = 'cleaning' WHERE id = ?", [roomId], conn);
  });
}

/**
 * ทำให้ห้องว่าง: ถ้ามีผู้พักอยู่จะย้ายออกให้ แล้วตั้งสถานะห้องตามที่ระบุ
 * ใช้กับปุ่ม "เปลี่ยนสถานะห้องเป็นว่าง" ของหน้าห้องพัก (ห้องที่ไม่มีผู้พักก็เรียกได้)
 */
export async function releaseRoom(roomId: number, finalStatus: 'vacant' | 'cleaning'): Promise<void> {
  await tx(async (conn) => {
    const room = await one('SELECT id FROM rooms WHERE id = ? FOR UPDATE', [roomId], conn);
    if (!room) throw new HttpError(404, 'ไม่พบห้องพัก');
    const resident = await one('SELECT id FROM residents WHERE room_id = ? AND is_active = 1', [roomId], conn);
    if (resident) await run('UPDATE residents SET room_id = NULL, is_active = 0 WHERE id = ?', [resident.id], conn);
    await run('UPDATE rooms SET status = ? WHERE id = ?', [finalStatus, roomId], conn);
  });
}
