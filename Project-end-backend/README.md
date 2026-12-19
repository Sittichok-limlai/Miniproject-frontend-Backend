# Rmutt Residence — Backend

Backend ของระบบหอพัก ใช้ **Node.js + Express + TypeScript + MySQL/MariaDB**
ให้ข้อมูลรูปแบบเดียวกับ `src/types.ts` ของ Frontend (`Project-end`) จึงนำไปแทนข้อมูลจำลองได้ตรงๆ

## 1. สิ่งที่ต้องมี
- [Node.js](https://nodejs.org) เวอร์ชัน LTS (18 ขึ้นไป)
- MySQL 5.7+ หรือ MariaDB 10.4+ (ติดตั้ง **XAMPP** แล้วกด Start ที่ MySQL ก็ใช้ได้เลย)

## 2. ติดตั้งและรัน (ครั้งแรก)
```bash
cd backend
npm install
cp .env.example .env          # Windows (cmd): copy .env.example .env
```
เปิดไฟล์ `.env` แล้วแก้ **อย่างน้อย 2 อย่าง**
1. `JWT_SECRET` ใส่ข้อความสุ่มยาวๆ ของคุณเอง (ห้ามใช้ค่าตัวอย่าง)
2. `DB_USER` / `DB_PASSWORD` ให้ตรงกับ MySQL ของคุณ (XAMPP: `root` และรหัสผ่านว่าง)

จากนั้น
```bash
npm run db:init     # สร้างฐานข้อมูล rmutt_residence + ตารางทั้งหมด
npm run seed        # ใส่ข้อมูลตัวอย่าง (ห้อง 120 ห้อง ผู้พัก 8 คน บิล แจ้งซ่อม ฯลฯ)
npm run dev         # เปิด API ที่ http://localhost:4000
```
ตรวจว่าทำงาน: เปิด http://localhost:4000/api/health ต้องเห็น `{"ok":true}`

> ใช้ phpMyAdmin แทนได้: สร้างฐานข้อมูล `rmutt_residence` (utf8mb4_unicode_ci) → Import ไฟล์ `schema.sql` → แล้วรัน `npm run seed`

## 3. บัญชีตัวอย่าง (จาก npm run seed)
| บทบาท | ล็อกอินด้วย | รหัสผ่าน |
|---|---|---|
| แอดมิน | `admin.niva` | `admin1234` (หรือค่า `SEED_ADMIN_PASSWORD`) |
| ผู้พัก | รหัสนักศึกษา `660000000001` ถึง `660000000008` | **เท่ากับรหัสนักศึกษา** |

ผู้พักที่เพิ่มผ่านระบบ จะได้รหัสผ่านเริ่มต้น = รหัสนักศึกษาเช่นกัน ให้เปลี่ยนเองที่ `POST /api/auth/change-password`
หรือให้แอดมินรีเซ็ตกลับเป็นรหัสนักศึกษาที่ `POST /api/residents/:id/reset-password`

## 4. รันคู่กับ Frontend
เปิด Terminal 2 หน้าต่าง
```bash
# Terminal 1 (backend)
npm run dev

# Terminal 2 (frontend)
cd Project-end && npm run dev      # http://localhost:5173
```
ถ้า Frontend ไม่ได้รันที่พอร์ต 5173 ให้แก้ `CORS_ORIGIN` ใน `.env`

## 5. ต่อ Frontend เข้ากับ API
1. คัดลอก `frontend-integration/api.ts` ไปไว้ที่ `Project-end/src/api.ts`
2. (ไม่บังคับ) สร้าง `Project-end/.env` ใส่ `VITE_API_URL=http://localhost:4000`
3. แทนข้อมูลจำลองใน `App.tsx` ด้วยการเรียก API เช่น
```tsx
import { admin, me, upload, assetUrl } from './api';

// โหลดข้อมูลตอนเปิดหน้าแอดมิน
useEffect(() => {
  admin.rooms().then(setRooms);
  admin.bills().then(setBills);
  admin.repairs().then(setRepairs);
}, []);

// ล็อกอิน (AdminLogin.tsx) -- ข้อความผิดพลาดเป็นภาษาไทยจากเซิร์ฟเวอร์
try { await admin.login(username, password, rememberMe); onLoginSuccess(); }
catch (e) { setErrorMessage((e as Error).message); }

// อนุมัติสลิป: อัปเดต state ด้วยบิลที่เซิร์ฟเวอร์ตอบกลับ
const onApproveBill = async (id: string) => {
  const updated = await admin.approveBill(id);
  setBills(bs => bs.map(b => b.id === id ? updated : b));
};

// ผู้พักส่งสลิป: อัปโหลดรูปก่อน แล้วส่ง path ที่ได้
const url = await upload(file, 'resident');
await me.submitSlip(bill.id, url);   // แสดงรูปด้วย <img src={assetUrl(bill.slipUrl)} />
```

## 6. ตาราง API (ทุกเส้นทางขึ้นต้นด้วย `/api`)
**ไม่ต้องล็อกอิน:** `GET /auth/public-info` · `POST /auth/admin/login` · `POST /auth/resident/login`
**ทั้งสองบทบาท:** `POST /auth/change-password` · `POST /uploads` (multipart ฟิลด์ `file`, รูปไม่เกิน 5 MB)

**ฝั่งแอดมิน (ต้องล็อกอินเป็นแอดมิน)**

| กลุ่ม | เส้นทาง |
|---|---|
| `rooms` | `GET /` (กรอง `?floor&status&q`) · `POST /` · `PATCH /:id` · `POST /:id/assign` · `POST /:id/vacate` |
| `residents` | `GET /` · `POST /` · `PATCH /:id` · `DELETE /:id` (ย้ายออก) · `POST /:id/reset-password` |
| `bills` | `GET /` (`?month&status&q`) · `POST /` · `POST /:id/approve` · `POST /:id/reject` · `PATCH /:id/status` |
| `repairs` | `GET /` · `POST /` · `PATCH /:id/status` · `PATCH /:id/technician` |
| `parcels` | `GET /` · `POST /` (สร้างประกาศพัสดุให้เอง) · `POST /:id/pickup` |
| `notices` | `GET /` · `POST /broadcast` |
| `chat` | `GET /conversations` · `GET /conversations/:id/messages` · `POST /conversations/:id/messages` · `PATCH /conversations/:id` |
| `settings` | `GET /` · `PUT /` |

**ฝั่งผู้พัก `/me` (เห็นเฉพาะข้อมูลของตัวเอง)**

| เส้นทาง | หน้าที่ |
|---|---|
| `GET /me` · `GET /me/info` | โปรไฟล์ / PromptPay และอัตราค่าบริการ |
| `GET /me/bills` · `POST /me/bills/:id/slip` | บิล / ส่งสลิป |
| `GET /me/repairs` · `POST /me/repairs` · `POST /me/repairs/:id/cancel` | แจ้งซ่อม |
| `GET /me/parcels` · `GET /me/notices` · `POST /me/notices/:id/read` | พัสดุ / ประกาศ |
| `GET /me/chat` · `POST /me/chat/messages` | แชท |

ทุก error ตอบเป็น `{ "error": "ข้อความภาษาไทย" }` พร้อมรหัส HTTP ที่เหมาะสม (400 ข้อมูลผิด, 401 ยังไม่ล็อกอิน, 403 ไม่มีสิทธิ์, 404 ไม่พบ, 409 ขัดแย้งกับสถานะปัจจุบัน)

## 7. กติกาของระบบที่ควรรู้
- **ยอดบิลคำนวณที่เซิร์ฟเวอร์** จากเลขมิเตอร์ × อัตราในหน้า "ตั้งค่า" ยอดรวมที่หน้าเว็บส่งมาจะถูกเมินเสมอ อัตราใหม่มีผลกับบิลที่สร้างหลังจากนั้น
- **1 ห้อง = ผู้พัก 1 คน** (ตามโครงสร้าง `Room` ใน types.ts) ห้องต้องเป็น "ว่าง" จึงเพิ่มผู้พักได้ ย้ายออกแล้วห้องเป็น "รอทำความสะอาด" และบัญชีผู้พักถูกปิด (ประวัติบิล/แจ้งซ่อมยังอยู่)
- มอบหมายช่าง → งานที่ "รอดำเนินการ" เปลี่ยนเป็น "กำลังดำเนินการ" อัตโนมัติ
- วันที่ที่ส่งกลับเป็นข้อความไทย เช่น `20 ก.พ. 2569 - 18:05 น.` ตามที่หน้าเว็บแสดงอยู่ (เวลาไทย UTC+7)
- แดชบอร์ดไม่มี endpoint แยก เพราะ `DashboardView` คำนวณจากรายการห้อง/บิล/แจ้งซ่อมอยู่แล้ว

## 8. ยังไม่ได้ทำ (ตั้งใจเว้นไว้)
- **ส่งข้อความเข้า LINE จริง:** ตอนนี้ "ประกาศ" บันทึกลงฐานข้อมูลและแสดงในหน้าผู้พักเท่านั้น ถ้าจะส่งเข้า LINE OA ต้องมี Channel Access Token จากเจ้าของบัญชี แล้วเพิ่มการเรียก LINE Messaging API ใน `routes/notices.ts` และ `routes/parcels.ts`
- ตั้งสถานะบิล "เกินกำหนด" อัตโนมัติ (ตอนนี้แอดมินกดเองด้วย `PATCH /bills/:id/status`) เพราะโครงสร้างบิลยังไม่มีวันครบกำหนด
- เก็บรูปอัปโหลดในโฟลเดอร์ `uploads/` ของเครื่อง (ชื่อไฟล์สุ่ม เดาไม่ได้ แต่ใครมีลิงก์ก็เปิดดูได้) ถ้าขึ้นเซิร์ฟเวอร์จริงควรย้ายไปที่เก็บไฟล์แบบมีสิทธิ์เข้าถึง

## 9. ก่อนใช้งานจริง (Checklist)
- [ ] ตั้ง `JWT_SECRET` ใหม่ และเปลี่ยนรหัสผ่านแอดมิน (`admin1234`) ทันที
- [ ] ใช้ HTTPS (เช่นผ่าน Nginx / Cloudflare) เพราะ token และรหัสผ่านวิ่งผ่านเครือข่าย
- [ ] สร้างผู้ใช้ MySQL เฉพาะสำหรับแอปนี้ อย่าใช้ `root`
- [ ] ตั้ง `CORS_ORIGIN` เป็นโดเมนจริงของหน้าเว็บเท่านั้น
- [ ] ข้อมูลใน seed เป็นข้อมูลสมมติ ห้ามนำไปใช้กับข้อมูลนักศึกษาจริง ถ้ามีข้อมูลจริงต้องคำนึงถึง PDPA (ข้อมูลส่วนบุคคล)

## 10. ทดสอบ
```bash
npm run seed -- --reset    # ⚠️ ล้างข้อมูลทั้งหมดแล้วใส่ตัวอย่างใหม่
npm run dev                # เปิด API ค้างไว้ (อีกหน้าต่าง)
npm run smoke              # ทดสอบ 61 ข้อ (ล็อกอิน บิล สลิป แจ้งซ่อม แชท สิทธิ์ ฯลฯ)
```
`smoke` เพิ่มข้อมูลทดสอบลงฐานข้อมูล จึงรันซ้ำได้ต่อเมื่อ `seed -- --reset` ก่อนทุกครั้ง

## โครงสร้างโฟลเดอร์
```
schema.sql                    ตารางทั้งหมด (11 ตาราง)
src/index.ts                  จุดเริ่มต้นของเซิร์ฟเวอร์
src/routes/                   เส้นทาง API แยกตามหน้า
src/services/                 ตรรกะที่ใช้ร่วมกัน (ย้ายเข้า/ออก, แจ้งซ่อม, แชท)
src/mappers.ts                แปลงข้อมูลฐานข้อมูล -> รูปแบบ types.ts
src/seed.ts  src/initDb.ts    ข้อมูลตัวอย่าง / สร้างฐานข้อมูล
scripts/smoke.mjs             สคริปต์ทดสอบ
frontend-integration/api.ts   ไฟล์สำหรับคัดลอกไปไว้ใน Frontend
```
