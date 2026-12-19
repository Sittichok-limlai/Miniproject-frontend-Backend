import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { config } from './config';
import { HttpError } from './util';

export type Role = 'admin' | 'resident';
export interface AuthUser {
  id: number;
  role: Role;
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

/** ใช้ครอบ router: ต้องมี Authorization: Bearer <token> และ role ตรงตามที่กำหนด */
export const requireAuth =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw new HttpError(401, 'กรุณาเข้าสู่ระบบ');
    try {
      const payload = jwt.verify(token, config.jwtSecret) as jwt.JwtPayload;
      const role = payload.role as Role;
      if (!roles.includes(role)) throw new HttpError(403, 'ไม่มีสิทธิ์ใช้งานส่วนนี้');
      req.user = { id: Number(payload.sub), role };
      next();
    } catch (e) {
      if (e instanceof HttpError) throw e;
      throw new HttpError(401, 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
    }
  };
