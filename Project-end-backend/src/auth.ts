import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { config } from './config';
import { one } from './db';
import { HttpError } from './util';

export type Role = 'admin' | 'resident';
export type AdminRole = 'admin' | 'superadmin';
export interface AuthUser {
  id: number;
  role: Role;
  adminRole?: AdminRole; // มีเฉพาะแอดมิน (ดึงจากฐานข้อมูลทุกครั้ง ไม่เชื่อค่าใน token)
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: AuthUser): string {
  return jwt.sign({ role: user.role }, config.jwtSecret, { subject: String(user.id), expiresIn: '8h' });
}

/**
 * ใช้ครอบ router: ต้องมี Authorization: Bearer <token> และ role ตรงตามที่กำหนด
 * สำหรับแอดมิน จะตรวจในฐานข้อมูลด้วยว่าบัญชียังอยู่และไม่ถูกระงับ (token ที่ออกไปแล้วจึงถูกตัดสิทธิ์ทันที)
 */
export const requireAuth =
  (...roles: Role[]) =>
  async (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw new HttpError(401, 'กรุณาเข้าสู่ระบบ');

    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(token, config.jwtSecret) as jwt.JwtPayload;
    } catch {
      throw new HttpError(401, 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
    }
    // โทเค็นรีเซ็ตรหัสผ่าน (มี purpose) ใช้เข้าระบบไม่ได้
    if (payload.purpose) throw new HttpError(401, 'เซสชันไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่');

    const role = payload.role as Role;
    if (!roles.includes(role)) throw new HttpError(403, 'ไม่มีสิทธิ์ใช้งานส่วนนี้');
    const user: AuthUser = { id: Number(payload.sub), role };

    if (role === 'admin') {
      const a = await one('SELECT role, account_status FROM admins WHERE id = ?', [user.id]);
      if (!a) throw new HttpError(401, 'ไม่พบบัญชีผู้ดูแลนี้แล้ว กรุณาเข้าสู่ระบบใหม่');
      if (a.account_status !== 'active') throw new HttpError(403, 'บัญชีนี้ถูกระงับการใช้งาน');
      user.adminRole = a.role as AdminRole;
    }
    req.user = user;
    next();
  };
