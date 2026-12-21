// ทดสอบ API ทั้งระบบแบบครบเส้นทาง (ต้องรันหลัง npm run seed และเปิด API แล้ว)
//   node scripts/smoke.mjs            (ค่าเริ่มต้น http://localhost:4000)

// ที่อยู่ API: อ่านจาก env API_URL ถ้าไม่ตั้งไว้ใช้ localhost:4000
const BASE = process.env.API_URL ?? 'http://localhost:4000';
// ตัวนับจำนวนเทสที่ผ่าน (pass) และไม่ผ่าน (fail)
let pass = 0, fail = 0;
// ฟังก์ชันตรวจผล: ถ้า cond เป็นจริงนับ pass, ไม่จริงนับ fail แล้วพิมพ์ ✓ / ✗ พร้อมชื่อเทส
// extra คือข้อมูลเพิ่มเติม (เช่น JSON ของผลลัพธ์) ที่จะแสดงเมื่อเทสล้มเหลวเท่านั้น
const ok = (cond, name, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? '  ✓' : '  ✗ FAIL'} ${name}${cond ? '' : ' ' + extra}`); };

// ฟังก์ชันกลางสำหรับเรียก API: คืนค่า { status, data }
// token = JWT สำหรับแนบ Authorization, body = ข้อมูล JSON, form = FormData (ใช้อัปโหลดไฟล์)
async function call(method, path, { token, body, form } = {}) {
  const headers = {};
  // ถ้ามี token ให้แนบเป็น Bearer token
  if (token) headers.Authorization = `Bearer ${token}`;
  // ถ้าส่ง JSON ต้องระบุ Content-Type
  if (body) headers['Content-Type'] = 'application/json';
  // ส่งคำขอ: ถ้ามี form ใช้ form, ถ้าไม่มีก็แปลง body เป็น JSON string, ถ้าไม่มีทั้งคู่ไม่ส่ง body
  const res = await fetch(BASE + path, { method, headers, body: form ?? (body ? JSON.stringify(body) : undefined) });
  // พยายามอ่านผลเป็น JSON ถ้าไม่ใช่ JSON (หรือว่าง) ให้เป็น null
  let data = null; try { data = await res.json(); } catch {}
  return { status: res.status, data };
}
// สร้างรูป PNG ขนาด 1x1 พิกเซลจาก base64 เพื่อใช้เป็นสลิปจำลอง
const png = () => new Blob([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), c => c.charCodeAt(0))], { type: 'image/png' });
// อัปโหลดรูปสลิปไปที่ /api/uploads ด้วย token ที่ระบุ (ส่งเป็น multipart form field ชื่อ "file")
const upload = async (token) => { const f = new FormData(); f.append('file', png(), 'slip.png'); return call('POST', '/api/uploads', { token, form: f }); };

// ฟังก์ชันหลักที่รันเทสทั้งหมดตามลำดับ
const run = async () => {
  console.log('— พื้นฐาน / ล็อกอิน');
  // เช็กว่า API ต่อฐานข้อมูลได้
  ok((await call('GET', '/api/health')).data?.ok === true, 'health ต่อ DB ได้');
  // แอดมินใส่รหัสผ่านผิด ต้องได้ 401
  ok((await call('POST', '/api/auth/admin/login', { body: { username: 'admin.niva', password: 'wrong' } })).status === 401, 'แอดมินรหัสผิด -> 401');
  // ล็อกอินแอดมินด้วยรหัสที่ถูก (ใช้ env ADMIN_PW หรือค่าเริ่มต้น admin1234) แล้วเก็บ token ไว้ใน A
  const A = (await call('POST', '/api/auth/admin/login', { body: { username: 'admin.niva', password: process.env.ADMIN_PW ?? 'admin1234' } })).data.token;
  ok(!!A, 'แอดมินล็อกอินสำเร็จ');
  // ล็อกอินผู้พักห้อง 103 (รหัสผ่านเริ่มต้น = รหัสนักศึกษา) ต้องได้ token และห้อง 103
  const R3 = (await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000003', password: '660000000003' } })).data;
  ok(!!R3.token && R3.resident.roomNumber === '103', 'ผู้พักล็อกอินด้วยรหัสนักศึกษา', JSON.stringify(R3));
  // เก็บ token ของผู้พักห้อง 103 ไว้ใน T3
  const T3 = R3.token;
  // ผู้พักใส่รหัสผ่านผิด ต้องได้ 401
  ok((await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000003', password: 'nope' } })).status === 401, 'ผู้พักรหัสผ่านผิด -> 401');

  console.log('— สิทธิ์การเข้าถึง');
  // ไม่แนบ token -> 401
  ok((await call('GET', '/api/rooms')).status === 401, 'ไม่มี token -> 401');
  // token ผู้พักเรียก API ของแอดมิน -> 403 (ล็อกอินแล้วแต่ไม่มีสิทธิ์)
  ok((await call('GET', '/api/rooms', { token: T3 })).status === 403, 'token ผู้พักเข้า API แอดมินไม่ได้ -> 403');
  // token แอดมินเรียก API ฝั่งผู้พัก (/me) -> 403
  ok((await call('GET', '/api/me/bills', { token: A })).status === 403, 'token แอดมินเข้า /me ไม่ได้ -> 403');
  // token ปลอม -> 401
  ok((await call('GET', '/api/rooms', { token: 'abc.def.ghi' })).status === 401, 'token ปลอม -> 401');

  console.log('— ห้องพัก');
  // ดึงรายการห้องทั้งหมด ต้องมี 120 ห้อง
  const rooms = (await call('GET', '/api/rooms', { token: A })).data;
  ok(rooms.length === 120, `มี 120 ห้อง (ได้ ${rooms.length})`);
  // หาห้อง 101 และตรวจว่าข้อมูลมีรูปแบบตรงกับ types.ts ฝั่งหน้าบ้าน
  const r101 = rooms.find(r => r.roomNumber === '101');
  ok(r101.status === 'occupied' && r101.residentName === 'สมชาย ใจดี' && typeof r101.price === 'number' && typeof r101.airConditioner === 'boolean', 'ห้อง 101 รูปแบบตรง types.ts', JSON.stringify(r101));
  // กรองตามชั้น 2 ต้องได้ 30 ห้อง
  ok((await call('GET', '/api/rooms?floor=2', { token: A })).data.length === 30, 'กรองชั้น 2 ได้ 30 ห้อง');
  // ลองโจมตี SQL injection ผ่านช่องค้นหา ต้องไม่ได้ผล (ผลลัพธ์ว่าง)
  ok((await call('GET', `/api/rooms?q=${encodeURIComponent("' OR 1=1 --")}`, { token: A })).data.length === 0, 'SQL injection ผ่านช่องค้นหาไม่ได้ผล');
  // หาห้อง 106 (ห้องว่าง) ไว้ใช้ทดสอบเพิ่ม/ย้ายผู้พัก
  const r106 = rooms.find(r => r.roomNumber === '106');
  // ห้องที่มีผู้พักอยู่ เปลี่ยนสถานะเป็น vacant ตรงๆ ไม่ได้ -> 409
  ok((await call('PATCH', `/api/rooms/${r101.id}`, { token: A, body: { status: 'vacant' } })).status === 409, 'ห้องมีผู้พัก เปลี่ยนเป็นว่างตรงๆ ไม่ได้ -> 409');
  // เพิ่มผู้พักใหม่เข้าห้อง 106 -> ห้องต้องเป็น occupied
  const asg = await call('POST', `/api/rooms/${r106.id}/assign`, { token: A, body: { residentName: 'ทดสอบ ระบบ', studentId: '669999999999', phone: '080-111-2222' } });
  ok(asg.status === 201 && asg.data.status === 'occupied' && asg.data.residentName === 'ทดสอบ ระบบ', 'เพิ่มผู้พักในห้องว่าง -> occupied', JSON.stringify(asg.data));
  // เพิ่มผู้พักซ้ำในห้องที่ไม่ว่างแล้ว -> 409
  ok((await call('POST', `/api/rooms/${r106.id}/assign`, { token: A, body: { residentName: 'คนที่สอง' } })).status === 409, 'เพิ่มผู้พักซ้ำในห้องที่ไม่ว่าง -> 409');
  // ผู้พักที่เพิ่งเพิ่ม ต้องล็อกอินได้ (รหัสผ่านเริ่มต้น = รหัสนักศึกษา)
  const newLogin = await call('POST', '/api/auth/resident/login', { body: { studentId: '669999999999', password: '669999999999' } });
  ok(newLogin.status === 200, 'ผู้พักที่เพิ่งเพิ่มล็อกอินได้');
  // ย้ายออกโดยไม่ระบุสถานะ -> ห้องกลับเป็น vacant
  ok((await call('POST', `/api/rooms/${r106.id}/vacate`, { token: A })).data.status === 'vacant', 'ย้ายออก (ไม่ระบุสถานะ) -> ห้องว่าง');
  // หลังย้ายออก token เดิมของผู้พักคนนั้นต้องใช้ไม่ได้ -> 401
  ok((await call('GET', '/api/me', { token: newLogin.data.token })).status === 401, 'ผู้พักที่ย้ายออกแล้ว token ใช้ไม่ได้');

  console.log('— บิล + สลิป');
  // ฟังก์ชันช่วยสร้างบิลห้อง 103 (แทนค่าบางช่องได้ด้วย extra) โดยตั้งใจส่ง grandTotal: 1 ที่ผิดไป เพื่อเทสว่าเซิร์ฟเวอร์ไม่เชื่อ
  const mk = (extra = {}) => call('POST', '/api/bills', { token: A, body: { roomNumber: '103', month: 'ธันวาคม 2568', rentAmount: 3500, waterPrev: 10, waterCurr: 20, elecPrev: 100, elecCurr: 150, commonFee: 300, grandTotal: 1, ...extra } });
  const b = await mk();
  // ค่าน้ำ 10 หน่วย x18=180, ค่าไฟ 50 x8=400, รวม 3500+180+400+300=4380 (ต้องไม่เชื่อ grandTotal:1 ที่ client ส่งมา)
  ok(b.status === 201 && b.data.waterTotal === 180 && b.data.elecTotal === 400 && b.data.grandTotal === 4380 && b.data.status === 'unpaid', 'สร้างบิล: เซิร์ฟเวอร์คำนวณยอดเอง (ไม่เชื่อ client)', JSON.stringify(b.data));
  // สร้างบิลห้อง+เดือนเดิมซ้ำ -> 409
  ok((await mk()).status === 409, 'บิลห้อง+เดือนซ้ำ -> 409');
  // มิเตอร์น้ำครั้งนี้ (5) น้อยกว่าครั้งก่อน (10) -> 400
  ok((await mk({ month: 'x', waterCurr: 5 })).status === 400, 'มิเตอร์ครั้งนี้น้อยกว่าครั้งก่อน -> 400');
  // ค่าเช่าติดลบ -> 400
  ok((await mk({ month: 'x', rentAmount: -5 })).status === 400, 'ตัวเลขติดลบ -> 400');
  // ผู้พักห้อง 103 ดูบิลตัวเอง ต้องเห็นบิลที่เพิ่งสร้าง และทุกบิลต้องเป็นของห้อง 103 เท่านั้น
  const my = (await call('GET', '/api/me/bills', { token: T3 })).data;
  ok(my.some(x => x.id === b.data.id) && my.every(x => x.roomNumber === '103'), 'ผู้พักเห็นเฉพาะบิลของตัวเอง');
  // ส่งสลิปเป็น URL จากเว็บภายนอก -> 400 (อนุญาตเฉพาะไฟล์ที่อัปโหลดเข้าระบบเอง)
  ok((await call('POST', `/api/me/bills/${b.data.id}/slip`, { token: T3, body: { slipUrl: 'https://evil.example/x.jpg' } })).status === 400, 'slipUrl จากเว็บภายนอก -> 400');
  // อัปโหลดรูปสลิป ต้องได้ 201 และ URL รูปแบบ /uploads/xxx.png
  const up = await upload(T3);
  ok(up.status === 201 && /^\/uploads\/[\w.-]+\.png$/.test(up.data.url), 'อัปโหลดรูปสลิปได้', JSON.stringify(up.data));
  // เปิดดูรูปที่อัปโหลด ต้องได้ 200 และ content-type เป็น image/png
  const img = await fetch(BASE + up.data.url);
  ok(img.status === 200 && img.headers.get('content-type') === 'image/png', 'เปิดดูรูปที่อัปโหลดได้');
  // ลองอัปโหลดไฟล์ HTML (มีสคริปต์) ที่ไม่ใช่รูป -> 400 (กัน XSS)
  const t = new FormData(); t.append('file', new Blob(['<script>alert(1)</script>'], { type: 'text/html' }), 'x.html');
  ok((await call('POST', '/api/uploads', { token: T3, form: t })).status === 400, 'อัปโหลดไฟล์ที่ไม่ใช่รูป -> 400');
  // หาบิลของห้อง 102 (คนอื่น) เดือนกุมภาพันธ์ 2569 จากข้อมูล seed
  const other = (await call('GET', '/api/bills?month=' + encodeURIComponent('กุมภาพันธ์ 2569'), { token: A })).data.find(x => x.roomNumber === '102');
  // ผู้พักห้อง 103 ส่งสลิปให้บิลของห้อง 102 -> 404 (ทำเหมือนไม่มีบิลนี้)
  ok((await call('POST', `/api/me/bills/${other.id}/slip`, { token: T3, body: { slipUrl: up.data.url } })).status === 404, 'ส่งสลิปให้บิลของคนอื่น -> 404');
  // ส่งสลิปให้บิลตัวเอง -> สถานะเป็น pending_verification, มี slipUrl และเวลา paidAt
  const sl = await call('POST', `/api/me/bills/${b.data.id}/slip`, { token: T3, body: { slipUrl: up.data.url } });
  ok(sl.data?.status === 'pending_verification' && sl.data.slipUrl === up.data.url && !!sl.data.paidAt, 'ส่งสลิป -> รอตรวจสอบ');
  // ส่งสลิปซ้ำขณะรอตรวจสอบ -> 409
  ok((await call('POST', `/api/me/bills/${b.data.id}/slip`, { token: T3, body: { slipUrl: up.data.url } })).status === 409, 'ส่งสลิปซ้ำ -> 409');
  // แอดมินปฏิเสธสลิป -> บิลกลับเป็น unpaid
  ok((await call('POST', `/api/bills/${b.data.id}/reject`, { token: A })).data.status === 'unpaid', 'แอดมินปฏิเสธสลิป -> unpaid');
  // ผู้พักส่งสลิปอีกครั้ง (หลังถูกปฏิเสธ)
  await call('POST', `/api/me/bills/${b.data.id}/slip`, { token: T3, body: { slipUrl: up.data.url } });
  // แอดมินอนุมัติสลิป -> สถานะ paid และ paidAt ลงท้ายด้วย "น." (รูปแบบเวลาไทย)
  const ap = await call('POST', `/api/bills/${b.data.id}/approve`, { token: A });
  ok(ap.data.status === 'paid' && /น\.$/.test(ap.data.paidAt), 'แอดมินอนุมัติสลิป -> paid', JSON.stringify(ap.data));
  // อนุมัติบิลที่จ่ายแล้วซ้ำ -> 409
  ok((await call('POST', `/api/bills/${b.data.id}/approve`, { token: A })).status === 409, 'อนุมัติซ้ำ -> 409');

  console.log('— แจ้งซ่อม');
  // ผู้พักแจ้งซ่อมแอร์ -> 201, สถานะ pending, เลขตั๋วรูปแบบ RP-xxxxx, ห้อง 103
  const rp = await call('POST', '/api/me/repairs', { token: T3, body: { category: 'เครื่องปรับอากาศ', title: 'แอร์เสียงดัง', description: 'ดังมากตอนเปิด', priority: 'ปกติ' } });
  ok(rp.status === 201 && rp.data.status === 'pending' && /^RP-\d{5}$/.test(rp.data.ticketNo) && rp.data.roomNumber === '103', 'ผู้พักแจ้งซ่อม', JSON.stringify(rp.data));
  // หมวดหมู่แจ้งซ่อมที่ไม่มีในระบบ -> 400
  ok((await call('POST', '/api/me/repairs', { token: T3, body: { category: 'ผิด', title: 'x' } })).status === 400, 'หมวดแจ้งซ่อมผิด -> 400');
  // แอดมินมอบหมายช่าง -> สถานะเปลี่ยนเป็น in_progress อัตโนมัติ
  ok((await call('PATCH', `/api/repairs/${rp.data.id}/technician`, { token: A, body: { technician: 'ช่างทดสอบ' } })).data.status === 'in_progress', 'มอบหมายช่าง -> กำลังดำเนินการ');
  // แอดมินปิดงานซ่อม -> สถานะ completed และมีเวลาเสร็จ (completedAt)
  const done = await call('PATCH', `/api/repairs/${rp.data.id}/status`, { token: A, body: { status: 'completed' } });
  ok(done.data.status === 'completed' && !!done.data.completedAt, 'ปิดงานซ่อม มีเวลาเสร็จ');
  // ผู้พักพยายามยกเลิกงานที่เสร็จแล้ว -> 409
  ok((await call('POST', `/api/me/repairs/${rp.data.id}/cancel`, { token: T3 })).status === 409, 'ยกเลิกงานที่ซ่อมเสร็จแล้วไม่ได้ -> 409');

  console.log('— พัสดุ + ประกาศ');
  // แอดมินรับพัสดุเข้าห้อง 103 -> สถานะ ready_for_pickup (พร้อมรับ)
  const pc = await call('POST', '/api/parcels', { token: A, body: { roomNumber: '103', trackingNumber: 'TEST123', carrier: 'Flash' } });
  ok(pc.status === 201 && pc.data.status === 'ready_for_pickup', 'รับพัสดุเข้าห้อง 103');
  // ผู้พักห้อง 103 ต้องเห็นพัสดุนี้
  ok((await call('GET', '/api/me/parcels', { token: T3 })).data.some(p => p.trackingNumber === 'TEST123'), 'ผู้พักเห็นพัสดุของห้องตัวเอง');
  // ล็อกอินผู้พักห้อง 101 (T1) เพื่อเช็กว่าห้องอื่นมองไม่เห็นข้อมูลห้อง 103
  const T1 = (await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000001', password: '660000000001' } })).data.token;
  ok(!(await call('GET', '/api/me/parcels', { token: T1 })).data.some(p => p.trackingNumber === 'TEST123'), 'ผู้พักห้องอื่นไม่เห็นพัสดุนี้');
  // ห้องอื่นต้องไม่เห็นประกาศ "พัสดุมาถึง" ของห้อง 103
  ok(!(await call('GET', '/api/me/notices', { token: T1 })).data.some(n => n.title.includes('TEST123')), 'ผู้พักห้องอื่นไม่เห็นประกาศ "พัสดุมาถึง" ของห้อง 103');
  // ห้อง 103 ต้องได้ประกาศพัสดุมาถึงอัตโนมัติ
  const n3 = (await call('GET', '/api/me/notices', { token: T3 })).data;
  ok(n3.some(n => n.title.includes('TEST123') && n.type === 'พัสดุมาถึง'), 'ห้อง 103 ได้ประกาศพัสดุมาถึงอัตโนมัติ');
  // แอดมินกดว่าผู้พักมารับพัสดุแล้ว -> picked_up
  ok((await call('POST', `/api/parcels/${pc.data.id}/pickup`, { token: A })).data.status === 'picked_up', 'รับพัสดุแล้ว');
  // แอดมินส่งประกาศถึงผู้พักทั้งหมด (ตามข้อมูล seed มี 8 คน) ยังไม่มีใครอ่าน
  const bc = await call('POST', '/api/notices/broadcast', { token: A, body: { title: 'ทดสอบประกาศ', target: 'ทั้งหมด' } });
  ok(bc.status === 201 && bc.data.totalRecipients === 8 && bc.data.readCount === 0, 'ส่งประกาศถึงทุกคน (8 คน)', JSON.stringify(bc.data));
  // ผู้พักห้อง 103 กดอ่านประกาศนี้ 2 ครั้ง
  await call('POST', `/api/me/notices/${bc.data.id}/read`, { token: T3 });
  await call('POST', `/api/me/notices/${bc.data.id}/read`, { token: T3 });
  // ยอดคนอ่านฝั่งแอดมินต้องเป็น 1 (ไม่นับซ้ำแม้กดสองครั้ง)
  ok((await call('GET', '/api/notices', { token: A })).data.find(n => n.id === bc.data.id).readCount === 1, 'นับคนอ่านประกาศ ไม่นับซ้ำ');

  console.log('— แชท');
  // ผู้พักส่งข้อความแชท หมวดการเงิน (billing) -> 201, ผู้ส่งเป็น resident, เวลารูปแบบ HH:MM
  const m1 = await call('POST', '/api/me/chat/messages', { token: T3, body: { text: 'สวัสดีครับ', category: 'billing' } });
  ok(m1.status === 201 && m1.data.sender === 'resident' && /^\d\d:\d\d$/.test(m1.data.timeFormatted), 'ผู้พักส่งข้อความ');
  // ส่งข้อความว่าง -> 400
  ok((await call('POST', '/api/me/chat/messages', { token: T3, body: {} })).status === 400, 'ข้อความว่าง -> 400');
  // แอดมินดูรายการห้องแชท หาห้องแชทของห้อง 103 ต้องมียังไม่อ่าน 1, หมวดแปลงเป็นภาษาไทย "การเงิน", ข้อความล่าสุดตรง
  const convs = (await call('GET', '/api/chat/conversations', { token: A })).data;
  const c3 = convs.find(c => c.roomNumber === '103');
  ok(c3 && c3.unreadCountForAdmin === 1 && c3.category === 'การเงิน' && c3.lastMessage === 'สวัสดีครับ', 'แอดมินเห็นห้องแชท + ยังไม่อ่าน 1', JSON.stringify(c3));
  // แอดมินเปิดอ่านข้อความในห้องแชท ต้องมี 1 ข้อความ
  const msgs = (await call('GET', `/api/chat/conversations/${c3.id}/messages`, { token: A })).data;
  ok(msgs.length === 1 && msgs[0].roomNumber === '103', 'แอดมินเปิดอ่านข้อความ');
  // หลังเปิดอ่านแล้ว ยอดค้างอ่านฝั่งแอดมินต้องเป็น 0
  ok((await call('GET', '/api/chat/conversations', { token: A })).data.find(c => c.roomNumber === '103').unreadCountForAdmin === 0, 'เปิดอ่านแล้ว ยอดค้างอ่านเป็น 0');
  // แอดมินตอบกลับ
  await call('POST', `/api/chat/conversations/${c3.id}/messages`, { token: A, body: { text: 'ยินดีครับ' } });
  // ผู้พักเปิดแชทตัวเอง ต้องเห็น 2 ข้อความ (ข้อความที่ 2 จากแอดมิน) และไม่มีค้างอ่านฝั่งผู้พัก (เพราะเปิดอ่านแล้ว)
  const mine = (await call('GET', '/api/me/chat', { token: T3 })).data;
  ok(mine.messages.length === 2 && mine.messages[1].sender === 'admin' && mine.conversation.unreadCountForResident === 0, 'ผู้พักเห็นคำตอบ');
  // แอดมินปิดเคสแชท -> resolved
  ok((await call('PATCH', `/api/chat/conversations/${c3.id}`, { token: A, body: { status: 'resolved' } })).data.status === 'resolved', 'ปิดเคสแชท');

  console.log('— ตั้งค่า + เปลี่ยนรหัสผ่าน');
  // อ่านค่าตั้งค่าระบบ: ค่าไฟ 8 บาท/หน่วย, ค่าน้ำ 18 บาท/หน่วย, ค่าส่วนกลาง 300
  const st = (await call('GET', '/api/settings', { token: A })).data;
  ok(st.elecRate === 8 && st.waterRate === 18 && st.commonFee === 300, 'อ่านค่าตั้งค่า');
  // เปลี่ยนค่าไฟเป็น 10 บาท/หน่วย
  await call('PUT', '/api/settings', { token: A, body: { ...st, elecRate: 10 } });
  // สร้างบิลใหม่ห้อง 105 (ใช้ไฟ 10 หน่วย) ต้องคิดอัตรา 10 -> 100 บาท
  const b2 = await call('POST', '/api/bills', { token: A, body: { roomNumber: '105', month: 'พฤศจิกายน 2568', rentAmount: 3500, elecPrev: 0, elecCurr: 10 } });
  ok(b2.data.elecUnitRate === 10 && b2.data.elecTotal === 100, 'เปลี่ยนอัตราไฟ มีผลกับบิลใหม่');
  // คืนค่าตั้งค่าเดิม เพื่อไม่ให้กระทบเทสอื่น
  await call('PUT', '/api/settings', { token: A, body: st });
  // เปลี่ยนรหัสผ่านโดยใส่รหัสเดิมผิด -> 400
  ok((await call('POST', '/api/auth/change-password', { token: T3, body: { currentPassword: 'ผิด', newPassword: 'newpassword1' } })).status === 400, 'เปลี่ยนรหัสผ่านโดยรหัสเดิมผิด -> 400');
  // รหัสใหม่สั้นเกินไป -> 400
  ok((await call('POST', '/api/auth/change-password', { token: T3, body: { currentPassword: '660000000003', newPassword: '123' } })).status === 400, 'รหัสผ่านใหม่สั้นเกินไป -> 400');
  // รหัสใหม่ไม่มีตัวพิมพ์ใหญ่/อักขระพิเศษ -> 400
  ok((await call('POST', '/api/auth/change-password', { token: T3, body: { currentPassword: '660000000003', newPassword: 'newpassword1' } })).status === 400, 'รหัสผ่านไม่มีพิมพ์ใหญ่/อักขระพิเศษ -> 400');
  // เปลี่ยนรหัสผ่านด้วยรหัสที่ผ่านกฎ
  await call('POST', '/api/auth/change-password', { token: T3, body: { currentPassword: '660000000003', newPassword: 'NewPass#2026' } });
  // ล็อกอินด้วยรหัสใหม่ต้องได้
  ok((await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000003', password: 'NewPass#2026' } })).status === 200, 'ล็อกอินด้วยรหัสผ่านใหม่ได้');
  // แอดมินรีเซ็ตรหัสผ่านผู้พักห้อง 103 (หา id จากรายชื่อผู้พักก่อน)
  const res3 = (await call('GET', '/api/residents', { token: A })).data.find(r => r.studentId === '660000000003');
  await call('POST', `/api/residents/${res3.id}/reset-password`, { token: A });
  // หลังรีเซ็ต ต้องล็อกอินด้วยรหัสนักศึกษา (รหัสเริ่มต้น) ได้อีกครั้ง
  ok((await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000003', password: '660000000003' } })).status === 200, 'แอดมินรีเซ็ตรหัสผ่านกลับเป็นรหัสนักศึกษา');
  // เรียกเส้นทางที่ไม่มีจริง ต้องได้ 404 (เป็น JSON)
  ok((await call('GET', '/api/nope', { token: A })).status === 404, 'เส้นทางที่ไม่มี -> 404 JSON');


  console.log('— ย้ายออก/ว่างห้อง (vacate)');
  // ห้อง 104 อยู่สถานะรอทำความสะอาด (ไม่มีผู้พัก) กด "ว่าง" แล้วต้องเป็น vacant
  const r104 = rooms.find(r => r.roomNumber === '104');
  ok(r104.status === 'cleaning' && (await call('POST', `/api/rooms/${r104.id}/vacate`, { token: A })).data.status === 'vacant', 'ห้องรอทำความสะอาด (ไม่มีผู้พัก) กด "ว่าง" ได้ -> vacant');
  // เพิ่มผู้พักชั่วคราวเข้าห้อง 106 อีกรอบ
  await call('POST', `/api/rooms/${r106.id}/assign`, { token: A, body: { residentName: 'ผู้พักชั่วคราว' } });
  // ย้ายออกโดยระบุ status=cleaning -> ห้องเป็นรอทำความสะอาด
  ok((await call('POST', `/api/rooms/${r106.id}/vacate`, { token: A, body: { status: 'cleaning' } })).data.status === 'cleaning', 'vacate พร้อม status=cleaning -> รอทำความสะอาด');

  console.log('— ลืมรหัสผ่าน (ยืนยัน 3 อย่าง)');
  // ฟังก์ชันช่วยเรียก API ยืนยันตัวตนก่อนรีเซ็ตรหัส (ต้องตรง 3 อย่าง: รหัสนักศึกษา + เลขห้อง + เบอร์โทร)
  const ver = (b) => call('POST', '/api/auth/verify-reset-identity', { body: b });
  // ข้อมูลที่ถูกต้องของผู้พักห้อง 102
  const good = { studentId: '660000000002', roomNumber: '102', phone: '081-000-0002' };
  // เบอร์ไม่ตรง -> 404 พร้อมข้อความ error ที่มีคำว่า "ไม่ตรง"
  const bad1 = await ver({ ...good, phone: '081-000-9999' });
  ok(bad1.status === 404 && /ไม่ตรง/.test(bad1.data.error), 'เบอร์ไม่ตรง -> 404 พร้อมข้อความ', JSON.stringify(bad1.data));
  // เลขห้องไม่ตรง -> 404
  ok((await ver({ ...good, roomNumber: '999' })).status === 404, 'ห้องไม่ตรง -> 404');
  // รหัสนักศึกษาไม่มีในระบบ -> 404
  ok((await ver({ ...good, studentId: '660000000099' })).status === 404, 'รหัสนักศึกษาไม่ตรง -> 404');
  // เบอร์โทรสั้นเกินไป (รูปแบบไม่ถูก) -> 400
  ok((await ver({ ...good, phone: '12345' })).status === 400, 'เบอร์สั้นเกินไป -> 400');
  // รหัสนักศึกษาของห้อง 102 แต่ใส่เลขห้อง 103 (มีจริงแต่ไม่ใช่ของคนนี้) -> 404
  ok((await ver({ ...good, roomNumber: '103' })).status === 404, 'รหัสนักศึกษาของห้อง 102 แต่ใส่ห้อง 103 -> 404');
  // ข้อมูลตรงทั้งหมด (เบอร์มีขีด) -> 200 และได้ resetToken
  const v1 = await ver(good);
  ok(v1.status === 200 && v1.data.ok === true && !!v1.data.resetToken, 'ข้อมูลตรง (เบอร์มีขีด) -> ได้ resetToken');
  // เบอร์ไม่มีขีดก็ต้องผ่านเช่นกัน (ระบบตัดขีดก่อนเทียบ) ได้ resetToken อีกใบ
  const v2 = await ver({ ...good, phone: '0810000002' });
  ok(v2.status === 200, 'เบอร์ไม่มีขีดก็ผ่าน');
  // เก็บ resetToken ใบแรกไว้ใช้ทดสอบ
  const RT = v1.data.resetToken;
  // resetToken ต้องใช้เรียก API ผู้พักไม่ได้ (token คนละประเภท)
  ok((await call('GET', '/api/me', { token: RT })).status === 401, 'resetToken เอาไปเรียก API ผู้พักไม่ได้');
  // resetToken ต้องใช้เรียก API แอดมินไม่ได้
  ok((await call('GET', '/api/rooms', { token: RT })).status === 401, 'resetToken เอาไปเรียก API แอดมินไม่ได้');
  // ล็อกอินผู้พักห้อง 102 ได้ token ปกติ (T2) แล้วลองเอาไปรีเซ็ตรหัส ต้องไม่ได้ -> 401
  const T2 = (await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000002', password: '660000000002' } })).data.token;
  ok((await call('POST', '/api/auth/reset-password', { body: { resetToken: T2, newPassword: 'Good#Pass1' } })).status === 401, 'โทเค็นล็อกอินใช้รีเซ็ตรหัสไม่ได้');
  // resetToken ปลอม -> 401
  ok((await call('POST', '/api/auth/reset-password', { body: { resetToken: 'x.y.z', newPassword: 'Good#Pass1' } })).status === 401, 'โทเค็นปลอม -> 401');
  // วนทดสอบรหัสผ่านใหม่ที่ "อ่อนเกินไป" แต่ละแบบ ต้องถูกปฏิเสธด้วย 400 ทุกกรณี
  for (const [pw, why] of [['abc', 'สั้น'], ['password1', 'ไม่มีพิมพ์ใหญ่/พิเศษ'], ['PASSWORD#1', 'ไม่มีพิมพ์เล็ก'], ['Password#', 'ไม่มีตัวเลข'], ['Password1', 'ไม่มีอักขระพิเศษ'], ['Pass word#1', 'มีช่องว่าง'], ['660000000002', 'ไม่ผ่านกฎ']]) {
    ok((await call('POST', '/api/auth/reset-password', { body: { resetToken: RT, newPassword: pw } })).status === 400, `รหัสใหม่อ่อน (${why}) -> 400`);
  }
  // ตั้งรหัสใหม่ที่ผ่านกฎ -> สำเร็จ
  ok((await call('POST', '/api/auth/reset-password', { body: { resetToken: RT, newPassword: 'Good#Pass1' } })).data?.ok === true, 'ตั้งรหัสใหม่ผ่านกฎ -> ok');
  // ใช้ resetToken ใบเดิมซ้ำไม่ได้ (ใช้ได้ครั้งเดียว)
  ok((await call('POST', '/api/auth/reset-password', { body: { resetToken: RT, newPassword: 'Other#Pass2' } })).status === 401, 'ใช้ resetToken เดิมซ้ำไม่ได้');
  // resetToken อีกใบ (v2) ที่ออกก่อนเปลี่ยนรหัส ก็ต้องใช้ไม่ได้แล้วเช่นกัน
  ok((await call('POST', '/api/auth/reset-password', { body: { resetToken: v2.data.resetToken, newPassword: 'Other#Pass2' } })).status === 401, 'resetToken อีกใบที่ออกก่อนเปลี่ยนรหัสก็ใช้ไม่ได้');
  // ล็อกอินด้วยรหัสใหม่ได้
  ok((await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000002', password: 'Good#Pass1' } })).status === 200, 'ล็อกอินด้วยรหัสใหม่ได้');
  // รหัสเก่า (รหัสนักศึกษา) ใช้ไม่ได้แล้ว
  ok((await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000002', password: '660000000002' } })).status === 401, 'รหัสเก่าใช้ไม่ได้แล้ว');

  console.log('— ตัวพิมพ์เล็ก-ใหญ่ตอนล็อกอิน');
  // username แอดมินต้องแยกตัวพิมพ์เล็ก/ใหญ่ (case-sensitive) พิมพ์ใหญ่ทั้งหมด -> 401
  ok((await call('POST', '/api/auth/admin/login', { body: { username: 'ADMIN.NIVA', password: 'admin1234' } })).status === 401, 'username แอดมินพิมพ์ใหญ่ -> 401');
  // สร้างผู้พักที่มีรหัสนักศึกษาตัวพิมพ์ผสม (Ab12CD34)
  const mixed = await call('POST', '/api/users', { token: A, body: { username: 'Ab12CD34', password: 'Temp1234', fullName: 'ทดสอบ ตัวพิมพ์', role: 'resident', phone: '082-111-2222', email: 'a@b.c' } });
  ok(mixed.status === 201, 'สร้างผู้พักรหัสผสมตัวพิมพ์', JSON.stringify(mixed.data));
  // ล็อกอินด้วยตัวพิมพ์ตรงเป๊ะ -> เข้าได้
  ok((await call('POST', '/api/auth/resident/login', { body: { studentId: 'Ab12CD34', password: 'Temp1234' } })).status === 200, 'รหัสนักศึกษาตัวพิมพ์ตรง -> เข้าได้');
  // ล็อกอินด้วยตัวพิมพ์เล็กทั้งหมด (ไม่ตรง) -> 401
  ok((await call('POST', '/api/auth/resident/login', { body: { studentId: 'ab12cd34', password: 'Temp1234' } })).status === 401, 'รหัสนักศึกษาตัวพิมพ์ไม่ตรง -> 401');

  console.log('— สถานะอ่านประกาศ (isRead)');
  // ประกาศของผู้พักห้อง 101: ทุกรายการต้องมี isRead เป็น boolean
  const n1 = (await call('GET', '/api/me/notices', { token: T1 })).data;
  ok(n1.length > 0 && n1.every(n => typeof n.isRead === 'boolean'), 'ทุกประกาศมี isRead เป็น boolean');
  // ประกาศแจ้งเตือนบิล (seed ไว้ว่าอ่านแล้ว) ต้องเป็น true และต้องมีอย่างน้อยหนึ่งรายการที่ยังไม่อ่าน (false)
  ok(n1.find(n => n.type === 'แจ้งเตือนบิล')?.isRead === true && n1.some(n => n.isRead === false), 'ประกาศที่อ่านแล้ว = true ที่ยังไม่อ่าน = false');
  // เลือกประกาศที่ยังไม่อ่านมาหนึ่งรายการ แล้วกดอ่าน
  const unread = n1.find(n => !n.isRead);
  await call('POST', `/api/me/notices/${unread.id}/read`, { token: T1 });
  // ดึงรายการใหม่ ประกาศนั้นต้องเป็น isRead = true
  ok((await call('GET', '/api/me/notices', { token: T1 })).data.find(n => n.id === unread.id).isRead === true, 'กดอ่านแล้ว isRead เปลี่ยนเป็น true');
  // แอดมินส่งประกาศเฉพาะห้อง 103
  const only103 = await call('POST', '/api/notices/broadcast', { token: A, body: { title: 'เฉพาะห้อง 103', target: 'เฉพาะห้อง', roomNumber: '103' } });
  // ผู้พักห้อง 101 พยายามกดอ่านประกาศของห้อง 103 -> 404
  ok((await call('POST', `/api/me/notices/${only103.data.id}/read`, { token: T1 })).status === 404, 'ตั้งอ่านแล้วกับประกาศของห้องอื่น -> 404');
  // และต้องไม่เห็นประกาศนั้นในรายการของตัวเอง
  ok(!(await call('GET', '/api/me/notices', { token: T1 })).data.some(n => n.id === only103.data.id), 'ผู้พักห้องอื่นไม่เห็นประกาศเฉพาะห้อง 103');
  // ฝั่งแอดมินไม่ควรมีฟิลด์ isRead (ใช้ readCount แทน)
  ok((await call('GET', '/api/notices', { token: A })).data.every(n => n.isRead === undefined), 'ฝั่งแอดมินไม่มี isRead (ใช้ readCount)');

  console.log('— จัดการบัญชีผู้ใช้ /api/users');
  // รายการบัญชีรวม ต้องมี superadmin (admin-1) และผู้พัก (id รูปแบบ res-ตัวเลข)
  const users = (await call('GET', '/api/users', { token: A })).data;
  ok(users.some(u => u.id === 'admin-1' && u.role === 'superadmin') && users.some(u => /^res-\d+$/.test(u.id) && u.role === 'resident'), 'รายการรวมแอดมิน (superadmin) และผู้พัก');
  // ผู้พักเรียก /api/users ไม่ได้ -> 403
  ok((await call('GET', '/api/users', { token: T3 })).status === 403, 'ผู้พักเรียก /api/users ไม่ได้ -> 403');
  // สร้างแอดมินด้วย username ซ้ำกับแอดมินที่มีอยู่ -> 409
  ok((await call('POST', '/api/users', { token: A, body: { username: 'admin.niva', password: 'Abcdef1', fullName: 'ซ้ำ', role: 'admin', phone: '', email: '' } })).status === 409, 'username ซ้ำกับแอดมิน -> 409');
  // สร้างแอดมินด้วย username ซ้ำกับรหัสนักศึกษาของผู้พัก -> 409 (username ต้องไม่ชนกันข้ามประเภท)
  ok((await call('POST', '/api/users', { token: A, body: { username: '660000000001', password: 'Abcdef1', fullName: 'ซ้ำ', role: 'admin', phone: '', email: '' } })).status === 409, 'username แอดมินซ้ำกับรหัสนักศึกษา -> 409');
  // รหัสผ่านสั้นกว่า 6 ตัวอักษร -> 400
  ok((await call('POST', '/api/users', { token: A, body: { username: 'newadmin', password: '123', fullName: 'x', role: 'admin', phone: '', email: '' } })).status === 400, 'รหัสผ่านสั้นกว่า 6 -> 400');
  // superadmin สร้างแอดมินทั่วไปคนใหม่ -> 201, role=admin, status=active, id รูปแบบ admin-ตัวเลข
  const na = await call('POST', '/api/users', { token: A, body: { username: 'admin.test', password: 'Test1234', fullName: 'แอดมินทดสอบ', role: 'admin', phone: '02-000-0000', email: 'x@y.z' } });
  ok(na.status === 201 && na.data.role === 'admin' && na.data.status === 'active' && /^admin-\d+$/.test(na.data.id), 'superadmin สร้างแอดมินใหม่', JSON.stringify(na.data));
  // ล็อกอินแอดมินใหม่ (token = AD) แล้วลองดูรายการบัญชี ต้องดูได้
  const AD = (await call('POST', '/api/auth/admin/login', { body: { username: 'admin.test', password: 'Test1234' } })).data.token;
  ok(!!AD && (await call('GET', '/api/users', { token: AD })).status === 200, 'แอดมินทั่วไปดูรายการบัญชีได้');
  // แอดมินทั่วไปสร้างแอดมินคนอื่นไม่ได้ (เฉพาะ superadmin) -> 403
  ok((await call('POST', '/api/users', { token: AD, body: { username: 'admin.x', password: 'Test1234', fullName: 'x', role: 'admin', phone: '', email: '' } })).status === 403, 'แอดมินทั่วไปสร้างแอดมินไม่ได้ -> 403');
  // แอดมินทั่วไปลบ superadmin ไม่ได้ -> 403
  ok((await call('DELETE', '/api/users/admin-1', { token: AD })).status === 403, 'แอดมินทั่วไปลบ superadmin ไม่ได้ -> 403');
  // แอดมินทั่วไปเลื่อนตำแหน่งตัวเองเป็น superadmin ไม่ได้ -> 403
  ok((await call('PATCH', `/api/users/${na.data.id}`, { token: AD, body: { role: 'superadmin' } })).status === 403, 'แอดมินทั่วไปเลื่อนตัวเองเป็น superadmin ไม่ได้ -> 403');
  // แอดมินแก้ข้อมูลของตัวเอง (เบอร์โทร) ได้
  ok((await call('PATCH', `/api/users/${na.data.id}`, { token: AD, body: { phone: '02-999-9999' } })).data?.phone === '02-999-9999', 'แอดมินแก้ข้อมูลตัวเองได้');
  // แอดมินทั่วไปสร้างผู้พักที่ยังไม่ได้จัดห้อง -> 201 และไม่มี roomNumber
  const nr = await call('POST', '/api/users', { token: AD, body: { username: '669000000001', password: 'Temp1234', fullName: 'ผู้พักไม่มีห้อง', role: 'resident', gender: 'หญิง', faculty: 'ศิลปศาสตร์', phone: '083-333-3333', email: 'r@r.r' } });
  ok(nr.status === 201 && nr.data.role === 'resident' && nr.data.roomNumber === undefined, 'แอดมินสร้างผู้พักที่ยังไม่จัดห้อง', JSON.stringify(nr.data));
  // ระงับบัญชีผู้พัก -> status = inactive
  ok((await call('PATCH', `/api/users/${nr.data.id}/status`, { token: AD, body: { status: 'inactive' } })).data?.status === 'inactive', 'ระงับบัญชีผู้พัก');
  // ผู้พักที่ถูกระงับล็อกอินไม่ได้ -> 403
  const susp = await call('POST', '/api/auth/resident/login', { body: { studentId: '669000000001', password: 'Temp1234' } });
  ok(susp.status === 403, 'ผู้พักที่ถูกระงับล็อกอินไม่ได้ -> 403', JSON.stringify(susp.data));
  // เปิดบัญชีกลับเป็น active แล้วล็อกอินได้ตามปกติ
  await call('PATCH', `/api/users/${nr.data.id}/status`, { token: AD, body: { status: 'active' } });
  ok((await call('POST', '/api/auth/resident/login', { body: { studentId: '669000000001', password: 'Temp1234' } })).status === 200, 'เปิดบัญชีอีกครั้งแล้วล็อกอินได้');
  // ดึงห้องว่างชั้น 1 มา 2 ห้อง (vA, vB) ไว้ใช้ทดสอบจัดห้อง/ย้ายห้อง
  const rooms2 = (await call('GET', '/api/rooms?status=vacant', { token: A })).data;
  const [vA, vB] = rooms2.filter(r => r.floor === 1);
  // สร้างผู้พักพร้อมจัดเข้าห้อง vA -> ผู้พักมีห้อง และห้องเปลี่ยนเป็น occupied
  const withRoom = await call('POST', '/api/users', { token: A, body: { username: '669000000002', password: 'Temp1234', fullName: 'ผู้พักมีห้อง', role: 'resident', roomNumber: vA.roomNumber, phone: '084-444-4444', email: '' } });
  ok(withRoom.status === 201 && withRoom.data.roomNumber === vA.roomNumber && (await call('GET', `/api/rooms/${vA.id}`, { token: A })).data.status === 'occupied', 'สร้างผู้พักพร้อมจัดห้อง -> ห้องเป็น occupied', JSON.stringify(withRoom.data));
  // จัดผู้พักคนอื่นเข้าห้อง vA ที่มีคนอยู่แล้ว -> 409
  ok((await call('POST', '/api/users', { token: A, body: { username: '669000000003', password: 'Temp1234', fullName: 'ห้องซ้ำ', role: 'resident', roomNumber: vA.roomNumber, phone: '', email: '' } })).status === 409, 'จัดผู้พักเข้าห้องที่ไม่ว่าง -> 409');
  // ย้ายผู้พักจากห้อง vA ไปห้อง vB -> ห้องเก่า (vA) เป็นรอทำความสะอาด, ห้องใหม่ (vB) เป็น occupied
  const moved = await call('PATCH', `/api/users/${withRoom.data.id}`, { token: A, body: { roomNumber: vB.roomNumber } });
  ok(moved.data?.roomNumber === vB.roomNumber && (await call('GET', `/api/rooms/${vA.id}`, { token: A })).data.status === 'cleaning' && (await call('GET', `/api/rooms/${vB.id}`, { token: A })).data.status === 'occupied', 'ย้ายห้อง: ห้องเก่ารอทำความสะอาด ห้องใหม่มีผู้พัก', JSON.stringify(moved.data));
  // รีเซ็ตรหัสผู้พักโดยไม่ระบุรหัสใหม่ -> กลับเป็นรหัสนักศึกษา และล็อกอินด้วยรหัสนั้นได้
  ok((await call('POST', `/api/users/${withRoom.data.id}/reset-password`, { token: A, body: {} })).data?.ok === true && (await call('POST', '/api/auth/resident/login', { body: { studentId: '669000000002', password: '669000000002' } })).status === 200, 'รีเซ็ตรหัสผ่านผู้พัก (ไม่ระบุ) -> กลับเป็นรหัสนักศึกษา');
  // รีเซ็ตรหัสผู้พักเป็นรหัสที่แอดมินกำหนดเอง (Custom99) แล้วล็อกอินได้
  ok((await call('POST', `/api/users/${withRoom.data.id}/reset-password`, { token: A, body: { newPassword: 'Custom99' } })).data?.ok === true && (await call('POST', '/api/auth/resident/login', { body: { studentId: '669000000002', password: 'Custom99' } })).status === 200, 'รีเซ็ตรหัสผ่านเป็นค่าที่แอดมินกำหนด');
  // รีเซ็ตรหัสของแอดมินต้องระบุรหัสใหม่เสมอ (ไม่มีรหัสนักศึกษาให้ใช้เป็นค่าเริ่มต้น) -> 400
  ok((await call('POST', `/api/users/${na.data.id}/reset-password`, { token: A, body: {} })).status === 400, 'รีเซ็ตรหัสแอดมินต้องระบุรหัสใหม่ -> 400');
  // ลบผู้พัก -> ปิดบัญชี, ห้องที่เขาอยู่ (vB) เป็นรอทำความสะอาด, ล็อกอินไม่ได้อีก (401)
  ok((await call('DELETE', `/api/users/${withRoom.data.id}`, { token: A })).data?.ok === true && (await call('GET', `/api/rooms/${vB.id}`, { token: A })).data.status === 'cleaning' && (await call('POST', '/api/auth/resident/login', { body: { studentId: '669000000002', password: 'Custom99' } })).status === 401, 'ลบผู้พัก -> ปิดบัญชีและห้องรอทำความสะอาด');
  // superadmin ระงับบัญชีตัวเองไม่ได้ -> 409
  ok((await call('PATCH', '/api/users/admin-1/status', { token: A, body: { status: 'inactive' } })).status === 409, 'ระงับบัญชีตัวเอง -> 409');
  // ลบบัญชีตัวเองไม่ได้ -> 409
  ok((await call('DELETE', '/api/users/admin-1', { token: A })).status === 409, 'ลบบัญชีตัวเอง -> 409');
  // ลดระดับ superadmin คนสุดท้ายไม่ได้ (ต้องเหลืออย่างน้อย 1 คน) -> 409
  ok((await call('PATCH', '/api/users/admin-1', { token: A, body: { role: 'admin' } })).status === 409, 'ลดระดับ superadmin คนสุดท้าย -> 409');
  // superadmin ระงับแอดมินทั่วไป (admin.test) ได้
  ok((await call('PATCH', `/api/users/${na.data.id}/status`, { token: A, body: { status: 'inactive' } })).data?.status === 'inactive', 'superadmin ระงับแอดมินได้');
  // แอดมินที่ถูกระงับ ใช้ token เดิมต่อไม่ได้ทันที -> 403
  ok((await call('GET', '/api/users', { token: AD })).status === 403, 'แอดมินที่ถูกระงับ ใช้ token เดิมไม่ได้ทันที -> 403');
  // แอดมินที่ถูกระงับล็อกอินใหม่ไม่ได้ -> 403
  ok((await call('POST', '/api/auth/admin/login', { body: { username: 'admin.test', password: 'Test1234' } })).status === 403, 'แอดมินที่ถูกระงับล็อกอินไม่ได้ -> 403');
  // ลบแอดมิน -> สำเร็จ และ token เดิมใช้ไม่ได้ต่อ (401 เพราะบัญชีไม่มีแล้ว)
  ok((await call('DELETE', `/api/users/${na.data.id}`, { token: A })).data?.ok === true && (await call('GET', '/api/users', { token: AD })).status === 401, 'ลบแอดมิน -> token เดิมใช้ไม่ได้ -> 401');
  // id ที่ไม่มีในระบบ -> 404 (GET) และ id รูปแบบผิด -> 400 (PATCH)
  ok((await call('GET', '/api/users/xyz', { token: A })).status === 404 && (await call('PATCH', '/api/users/bad-id', { token: A, body: {} })).status === 400, 'id ผิดรูปแบบ -> 400');

  // สรุปผลรวม แล้วจบโปรแกรมด้วย exit code 1 ถ้ามีเทสล้มเหลว (เหมาะกับใช้ใน CI) หรือ 0 ถ้าผ่านหมด
  console.log(`\nผลรวม: ผ่าน ${pass} / ล้มเหลว ${fail}`);
  process.exit(fail ? 1 : 0);
};
// เริ่มรันเทสทั้งหมด ถ้ามี error ที่ไม่คาดคิด (เช่น เชื่อมต่อ API ไม่ได้) ให้พิมพ์ error แล้วจบด้วย exit code 1
run().catch((e) => { console.error(e); process.exit(1); });