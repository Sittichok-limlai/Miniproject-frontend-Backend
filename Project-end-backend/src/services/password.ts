import { HttpError } from '../util';

export const MAX_PASSWORD_LENGTH = 72; // bcrypt อ่านได้ไม่เกิน 72 ไบต์

/** กฎเดียวกับ evaluatePassword() ในหน้าบ้าน (src/authSecurity.ts) คืนรายการข้อที่ยังไม่ผ่าน */
export function passwordProblems(password: string, username = ''): string[] {
  const problems: string[] = [];
  if (password.length < 8) problems.push('ต้องยาวอย่างน้อย 8 ตัวอักษร');
  if (password.length > MAX_PASSWORD_LENGTH) problems.push(`ต้องยาวไม่เกิน ${MAX_PASSWORD_LENGTH} ตัวอักษร`);
  if (!/[A-Z]/.test(password)) problems.push('ต้องมีตัวพิมพ์ใหญ่ (A-Z)');
  if (!/[a-z]/.test(password)) problems.push('ต้องมีตัวพิมพ์เล็ก (a-z)');
  if (!/[0-9]/.test(password)) problems.push('ต้องมีตัวเลข (0-9)');
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password)) problems.push('ต้องมีอักขระพิเศษ (!@#$%^&* ฯลฯ)');
  if (/\s/.test(password)) problems.push('ห้ามมีช่องว่าง');
  const u = username.trim();
  if (u && password.toLowerCase() === u.toLowerCase()) problems.push('ห้ามซ้ำกับชื่อผู้ใช้งาน');
  return problems;
}

/** รหัสผ่านที่ผู้ใช้ตั้งเอง (ลืมรหัสผ่าน / เปลี่ยนรหัสผ่าน) ต้องผ่านครบทุกข้อ */
export function assertStrongPassword(password: string, username = ''): void {
  const problems = passwordProblems(password, username);
  if (problems.length) throw new HttpError(400, `รหัสผ่านใหม่ไม่ปลอดภัยพอ: ${problems.join(', ')}`);
}

/** รหัสผ่านชั่วคราวที่แอดมินตั้งให้ (หน้าจัดการผู้ใช้กำหนดขั้นต่ำ 6 ตัว) */
export function assertAdminSetPassword(password: string): void {
  if (password.length < 6 || password.length > MAX_PASSWORD_LENGTH) {
    throw new HttpError(400, `รหัสผ่านต้องยาว 6-${MAX_PASSWORD_LENGTH} ตัวอักษร`);
  }
}
