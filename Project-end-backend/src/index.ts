import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import { config } from './config';
import { pool } from './db';
import { ensureSchema } from './ensureSchema';
import { HttpError } from './util';
import authRoutes from './routes/auth';
import billRoutes from './routes/bills';
import bookingRoutes from './routes/bookings';
import chatRoutes from './routes/chat';
import meRoutes from './routes/me';
import noticeRoutes from './routes/notices';
import parcelRoutes from './routes/parcels';
import repairRoutes from './routes/repairs';
import residentRoutes from './routes/residents';
import roomRoutes from './routes/rooms';
import settingsRoutes from './routes/settings';
import uploadRoutes from './routes/uploads';
import userRoutes from './routes/users';

const app = express();
app.disable('x-powered-by');
// รูปที่อัปโหลดต้องโหลดข้ามพอร์ตได้ (Frontend อยู่ :5173, API อยู่ :4000)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.corsOrigins }));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(config.uploadDir, { index: false, dotfiles: 'deny' }));

app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true });
});

app.use('/api/auth', authRoutes);
app.use('/api/me', meRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/residents', residentRoutes);
app.use('/api/bills', billRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/repairs', repairRoutes);
app.use('/api/parcels', parcelRoutes);
app.use('/api/notices', noticeRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/users', userRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'ไม่พบ API เส้นทางนี้' });
});

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'ไฟล์ใหญ่เกิน 5 MB' : 'อัปโหลดไฟล์ไม่สำเร็จ' });
  }
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'รูปแบบ JSON ไม่ถูกต้อง' });
  if (err?.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'ข้อมูลซ้ำกับที่มีอยู่แล้ว' });
  if (err?.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ error: 'ข้อมูลนี้ถูกใช้งานอยู่ จึงลบไม่ได้' });
  console.error(err);
  res.status(500).json({ error: 'เกิดข้อผิดพลาดภายในระบบ' });
});

async function main() {
  try {
    await pool.query('SELECT 1');
    await ensureSchema();
  } catch (e: any) {
    console.error(`\n❌ เชื่อมต่อ MySQL ไม่ได้ (${e.code ?? e.message})`);
    console.error('   ตรวจว่าเปิด MySQL/XAMPP แล้ว และค่า DB_* ใน .env ถูกต้อง แล้วรัน npm run db:init\n');
    process.exit(1);
  }
  app.listen(config.port, () => console.log(`✅ API พร้อมใช้งานที่ http://localhost:${config.port}`));
}
main();
