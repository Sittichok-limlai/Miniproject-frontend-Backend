import { z } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** ตรวจข้อมูลที่ส่งมาด้วย zod ถ้าผิดจะตอบ 400 พร้อมข้อความบอกว่าฟิลด์ไหนผิด */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const r = schema.safeParse(data);
  if (!r.success) {
    const msg = r.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
    throw new HttpError(400, `ข้อมูลไม่ถูกต้อง (${msg})`);
  }
  return r.data;
}

export function idParam(v: unknown): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(400, 'id ไม่ถูกต้อง');
  return n;
}

// ---------- วันที่/เวลา (MySQL ถูกตั้งเป็น +07:00 อยู่แล้ว) ----------
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const DT = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/;

/** '2026-02-20 18:05:00' -> '20 ก.พ. 2569 - 18:05 น.' (รูปแบบเดียวกับที่หน้าเว็บแสดง) */
export function thaiDateTime(s?: string | null): string | undefined {
  if (!s) return undefined;
  const m = DT.exec(s);
  if (!m) return s;
  return `${+m[3]} ${MONTHS[+m[2] - 1]} ${+m[1] + 543} - ${m[4]}:${m[5]} น.`;
}

/** '2026-02-20 18:05:00' -> '18:05' */
export function timeHM(s: string): string {
  const m = DT.exec(s);
  return m ? `${m[4]}:${m[5]}` : s;
}

/** วันนี้แสดง HH:mm วันก่อนหน้าแสดง 'D ม.ค.' (ใช้กับรายการห้องแชท) */
export function shortTime(s: string): string {
  const m = DT.exec(s);
  if (!m) return s;
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  return `${m[1]}-${m[2]}-${m[3]}` === today ? `${m[4]}:${m[5]}` : `${+m[3]} ${MONTHS[+m[2] - 1]}`;
}

export const dateOnly = (s?: string | null): string => (s ? String(s).slice(0, 10) : '');
export const todayISO = (): string => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

/** เบอร์โทร: ตัด - ช่องว่าง และวงเล็บ ออก เหลือแต่ตัวเลข */
export const normalizePhone = (s: string): string => s.replace(/[-\s()]/g, '');
