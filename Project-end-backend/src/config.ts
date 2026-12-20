import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ override: true });

const jwtSecret = (process.env.JWT_SECRET ?? '').trim();
if (jwtSecret.length < 16) {
  throw new Error('ยังไม่ได้ตั้งค่า JWT_SECRET ในไฟล์ .env (ต้องยาวอย่างน้อย 16 ตัวอักษร)');
}

export const config = {
  port: Number((process.env.PORT ?? '4000').trim()),
  jwtSecret,
  corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(',').map((s) => s.trim()),
  rateLimit: {
    login: Number((process.env.RATE_LOGIN_LIMIT ?? '30').trim()),
    resetVerify: Number((process.env.RATE_RESET_VERIFY_LIMIT ?? '5').trim()),
    resetSubmit: Number((process.env.RATE_RESET_SUBMIT_LIMIT ?? '10').trim()),
  },
  uploadDir: path.resolve((process.env.UPLOAD_DIR ?? 'uploads').trim()),
  db: {
    host: (process.env.DB_HOST ?? '127.0.0.1').trim(),
    port: Number((process.env.DB_PORT ?? '3306').trim()),
    user: (process.env.DB_USER ?? 'root').trim(),
    password: (process.env.DB_PASSWORD ?? '').trim(),
    database: (process.env.DB_NAME ?? 'rmutt_residence').trim(),
  },
};