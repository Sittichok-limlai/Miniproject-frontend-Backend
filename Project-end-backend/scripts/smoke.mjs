// ทดสอบ API ทั้งระบบแบบครบเส้นทาง (ต้องรันหลัง npm run seed และเปิด API แล้ว)
//   node scripts/smoke.mjs            (ค่าเริ่มต้น http://localhost:4000)
const BASE = process.env.API_URL ?? 'http://localhost:4000';
let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? '  ✓' : '  ✗ FAIL'} ${name}${cond ? '' : ' ' + extra}`); };

async function call(method, path, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + path, { method, headers, body: form ?? (body ? JSON.stringify(body) : undefined) });
  let data = null; try { data = await res.json(); } catch {}
  return { status: res.status, data };
}
const png = () => new Blob([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), c => c.charCodeAt(0))], { type: 'image/png' });
const upload = async (token) => { const f = new FormData(); f.append('file', png(), 'slip.png'); return call('POST', '/api/uploads', { token, form: f }); };

const run = async () => {
  console.log('— พื้นฐาน / ล็อกอิน');
  ok((await call('GET', '/api/health')).data?.ok === true, 'health ต่อ DB ได้');
  ok((await call('POST', '/api/auth/admin/login', { body: { username: 'admin.niva', password: 'wrong' } })).status === 401, 'แอดมินรหัสผิด -> 401');
  const A = (await call('POST', '/api/auth/admin/login', { body: { username: 'admin.niva', password: process.env.ADMIN_PW ?? 'admin1234' } })).data.token;
  ok(!!A, 'แอดมินล็อกอินสำเร็จ');
  const R3 = (await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000003', password: '660000000003' } })).data;
  ok(!!R3.token && R3.resident.roomNumber === '103', 'ผู้พักล็อกอินด้วยรหัสนักศึกษา', JSON.stringify(R3));
  const T3 = R3.token;
  ok((await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000003', password: 'nope' } })).status === 401, 'ผู้พักรหัสผิด -> 401');

  console.log('— สิทธิ์การเข้าถึง');
  ok((await call('GET', '/api/rooms')).status === 401, 'ไม่มี token -> 401');
  ok((await call('GET', '/api/rooms', { token: T3 })).status === 403, 'token ผู้พักเข้า API แอดมินไม่ได้ -> 403');
  ok((await call('GET', '/api/me/bills', { token: A })).status === 403, 'token แอดมินเข้า /me ไม่ได้ -> 403');
  ok((await call('GET', '/api/rooms', { token: 'abc.def.ghi' })).status === 401, 'token ปลอม -> 401');

  console.log('— ห้องพัก');
  const rooms = (await call('GET', '/api/rooms', { token: A })).data;
  ok(rooms.length === 120, `มี 120 ห้อง (ได้ ${rooms.length})`);
  const r101 = rooms.find(r => r.roomNumber === '101');
  ok(r101.status === 'occupied' && r101.residentName === 'สมชาย ใจดี' && typeof r101.price === 'number' && typeof r101.airConditioner === 'boolean', 'ห้อง 101 รูปแบบตรง types.ts', JSON.stringify(r101));
  ok((await call('GET', '/api/rooms?floor=2', { token: A })).data.length === 30, 'กรองชั้น 2 ได้ 30 ห้อง');
  ok((await call('GET', `/api/rooms?q=${encodeURIComponent("' OR 1=1 --")}`, { token: A })).data.length === 0, 'SQL injection ผ่านช่องค้นหาไม่ได้ผล');
  const r106 = rooms.find(r => r.roomNumber === '106');
  ok((await call('PATCH', `/api/rooms/${r101.id}`, { token: A, body: { status: 'vacant' } })).status === 409, 'ห้องมีผู้พัก เปลี่ยนเป็นว่างตรงๆ ไม่ได้ -> 409');
  const asg = await call('POST', `/api/rooms/${r106.id}/assign`, { token: A, body: { residentName: 'ทดสอบ ระบบ', studentId: '669999999999', phone: '080-111-2222' } });
  ok(asg.status === 201 && asg.data.status === 'occupied' && asg.data.residentName === 'ทดสอบ ระบบ', 'เพิ่มผู้พักในห้องว่าง -> occupied', JSON.stringify(asg.data));
  ok((await call('POST', `/api/rooms/${r106.id}/assign`, { token: A, body: { residentName: 'คนที่สอง' } })).status === 409, 'เพิ่มผู้พักซ้ำในห้องที่ไม่ว่าง -> 409');
  const newLogin = await call('POST', '/api/auth/resident/login', { body: { studentId: '669999999999', password: '669999999999' } });
  ok(newLogin.status === 200, 'ผู้พักที่เพิ่งเพิ่มล็อกอินได้');
  ok((await call('POST', `/api/rooms/${r106.id}/vacate`, { token: A })).data.status === 'cleaning', 'ย้ายออก -> ห้องรอทำความสะอาด');
  ok((await call('GET', '/api/me', { token: newLogin.data.token })).status === 401, 'ผู้พักที่ย้ายออกแล้ว token ใช้ไม่ได้');

  console.log('— บิล + สลิป');
  const mk = (extra = {}) => call('POST', '/api/bills', { token: A, body: { roomNumber: '103', month: 'ธันวาคม 2568', rentAmount: 3500, waterPrev: 10, waterCurr: 20, elecPrev: 100, elecCurr: 150, commonFee: 300, grandTotal: 1, ...extra } });
  const b = await mk();
  // ค่าน้ำ 10 หน่วย x18=180, ค่าไฟ 50 x8=400, รวม 3500+180+400+300=4380 (ต้องไม่เชื่อ grandTotal:1 ที่ client ส่งมา)
  ok(b.status === 201 && b.data.waterTotal === 180 && b.data.elecTotal === 400 && b.data.grandTotal === 4380 && b.data.status === 'unpaid', 'สร้างบิล: เซิร์ฟเวอร์คำนวณยอดเอง (ไม่เชื่อ client)', JSON.stringify(b.data));
  ok((await mk()).status === 409, 'บิลห้อง+เดือนซ้ำ -> 409');
  ok((await mk({ month: 'x', waterCurr: 5 })).status === 400, 'มิเตอร์ครั้งนี้น้อยกว่าครั้งก่อน -> 400');
  ok((await mk({ month: 'x', rentAmount: -5 })).status === 400, 'ตัวเลขติดลบ -> 400');
  const my = (await call('GET', '/api/me/bills', { token: T3 })).data;
  ok(my.some(x => x.id === b.data.id) && my.every(x => x.roomNumber === '103'), 'ผู้พักเห็นเฉพาะบิลของตัวเอง');
  ok((await call('POST', `/api/me/bills/${b.data.id}/slip`, { token: T3, body: { slipUrl: 'https://evil.example/x.jpg' } })).status === 400, 'slipUrl จากเว็บภายนอก -> 400');
  const up = await upload(T3);
  ok(up.status === 201 && /^\/uploads\/[\w.-]+\.png$/.test(up.data.url), 'อัปโหลดรูปสลิปได้', JSON.stringify(up.data));
  const img = await fetch(BASE + up.data.url);
  ok(img.status === 200 && img.headers.get('content-type') === 'image/png', 'เปิดดูรูปที่อัปโหลดได้');
  const t = new FormData(); t.append('file', new Blob(['<script>alert(1)</script>'], { type: 'text/html' }), 'x.html');
  ok((await call('POST', '/api/uploads', { token: T3, form: t })).status === 400, 'อัปโหลดไฟล์ที่ไม่ใช่รูป -> 400');
  const other = (await call('GET', '/api/bills?month=' + encodeURIComponent('กุมภาพันธ์ 2569'), { token: A })).data.find(x => x.roomNumber === '102');
  ok((await call('POST', `/api/me/bills/${other.id}/slip`, { token: T3, body: { slipUrl: up.data.url } })).status === 404, 'ส่งสลิปให้บิลของคนอื่น -> 404');
  const sl = await call('POST', `/api/me/bills/${b.data.id}/slip`, { token: T3, body: { slipUrl: up.data.url } });
  ok(sl.data?.status === 'pending_verification' && sl.data.slipUrl === up.data.url && !!sl.data.paidAt, 'ส่งสลิป -> รอตรวจสอบ');
  ok((await call('POST', `/api/me/bills/${b.data.id}/slip`, { token: T3, body: { slipUrl: up.data.url } })).status === 409, 'ส่งสลิปซ้ำ -> 409');
  ok((await call('POST', `/api/bills/${b.data.id}/reject`, { token: A })).data.status === 'unpaid', 'แอดมินปฏิเสธสลิป -> unpaid');
  await call('POST', `/api/me/bills/${b.data.id}/slip`, { token: T3, body: { slipUrl: up.data.url } });
  const ap = await call('POST', `/api/bills/${b.data.id}/approve`, { token: A });
  ok(ap.data.status === 'paid' && /น\.$/.test(ap.data.paidAt), 'แอดมินอนุมัติสลิป -> paid', JSON.stringify(ap.data));
  ok((await call('POST', `/api/bills/${b.data.id}/approve`, { token: A })).status === 409, 'อนุมัติซ้ำ -> 409');

  console.log('— แจ้งซ่อม');
  const rp = await call('POST', '/api/me/repairs', { token: T3, body: { category: 'เครื่องปรับอากาศ', title: 'แอร์เสียงดัง', description: 'ดังมากตอนเปิด', priority: 'ปกติ' } });
  ok(rp.status === 201 && rp.data.status === 'pending' && /^RP-\d{5}$/.test(rp.data.ticketNo) && rp.data.roomNumber === '103', 'ผู้พักแจ้งซ่อม', JSON.stringify(rp.data));
  ok((await call('POST', '/api/me/repairs', { token: T3, body: { category: 'ผิด', title: 'x' } })).status === 400, 'หมวดแจ้งซ่อมผิด -> 400');
  ok((await call('PATCH', `/api/repairs/${rp.data.id}/technician`, { token: A, body: { technician: 'ช่างทดสอบ' } })).data.status === 'in_progress', 'มอบหมายช่าง -> กำลังดำเนินการ');
  const done = await call('PATCH', `/api/repairs/${rp.data.id}/status`, { token: A, body: { status: 'completed' } });
  ok(done.data.status === 'completed' && !!done.data.completedAt, 'ปิดงานซ่อม มีเวลาเสร็จ');
  ok((await call('POST', `/api/me/repairs/${rp.data.id}/cancel`, { token: T3 })).status === 409, 'ยกเลิกงานที่ซ่อมเสร็จแล้วไม่ได้ -> 409');

  console.log('— พัสดุ + ประกาศ');
  const pc = await call('POST', '/api/parcels', { token: A, body: { roomNumber: '103', trackingNumber: 'TEST123', carrier: 'Flash' } });
  ok(pc.status === 201 && pc.data.status === 'ready_for_pickup', 'รับพัสดุเข้าห้อง 103');
  ok((await call('GET', '/api/me/parcels', { token: T3 })).data.some(p => p.trackingNumber === 'TEST123'), 'ผู้พักเห็นพัสดุของห้องตัวเอง');
  const T1 = (await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000001', password: '660000000001' } })).data.token;
  ok(!(await call('GET', '/api/me/parcels', { token: T1 })).data.some(p => p.trackingNumber === 'TEST123'), 'ผู้พักห้องอื่นไม่เห็นพัสดุนี้');
  ok(!(await call('GET', '/api/me/notices', { token: T1 })).data.some(n => n.title.includes('TEST123')), 'ผู้พักห้องอื่นไม่เห็นประกาศ "พัสดุมาถึง" ของห้อง 103');
  const n3 = (await call('GET', '/api/me/notices', { token: T3 })).data;
  ok(n3.some(n => n.title.includes('TEST123') && n.type === 'พัสดุมาถึง'), 'ห้อง 103 ได้ประกาศพัสดุมาถึงอัตโนมัติ');
  ok((await call('POST', `/api/parcels/${pc.data.id}/pickup`, { token: A })).data.status === 'picked_up', 'รับพัสดุแล้ว');
  const bc = await call('POST', '/api/notices/broadcast', { token: A, body: { title: 'ทดสอบประกาศ', target: 'ทั้งหมด' } });
  ok(bc.status === 201 && bc.data.totalRecipients === 8 && bc.data.readCount === 0, 'ส่งประกาศถึงทุกคน (8 คน)', JSON.stringify(bc.data));
  await call('POST', `/api/me/notices/${bc.data.id}/read`, { token: T3 });
  await call('POST', `/api/me/notices/${bc.data.id}/read`, { token: T3 });
  ok((await call('GET', '/api/notices', { token: A })).data.find(n => n.id === bc.data.id).readCount === 1, 'นับคนอ่านประกาศ ไม่นับซ้ำ');

  console.log('— แชท');
  const m1 = await call('POST', '/api/me/chat/messages', { token: T3, body: { text: 'สวัสดีครับ', category: 'billing' } });
  ok(m1.status === 201 && m1.data.sender === 'resident' && /^\d\d:\d\d$/.test(m1.data.timeFormatted), 'ผู้พักส่งข้อความ');
  ok((await call('POST', '/api/me/chat/messages', { token: T3, body: {} })).status === 400, 'ข้อความว่าง -> 400');
  const convs = (await call('GET', '/api/chat/conversations', { token: A })).data;
  const c3 = convs.find(c => c.roomNumber === '103');
  ok(c3 && c3.unreadCountForAdmin === 1 && c3.category === 'การเงิน' && c3.lastMessage === 'สวัสดีครับ', 'แอดมินเห็นห้องแชท + ยังไม่อ่าน 1', JSON.stringify(c3));
  const msgs = (await call('GET', `/api/chat/conversations/${c3.id}/messages`, { token: A })).data;
  ok(msgs.length === 1 && msgs[0].roomNumber === '103', 'แอดมินเปิดอ่านข้อความ');
  ok((await call('GET', '/api/chat/conversations', { token: A })).data.find(c => c.roomNumber === '103').unreadCountForAdmin === 0, 'เปิดอ่านแล้ว ยอดค้างอ่านเป็น 0');
  await call('POST', `/api/chat/conversations/${c3.id}/messages`, { token: A, body: { text: 'ยินดีครับ' } });
  const mine = (await call('GET', '/api/me/chat', { token: T3 })).data;
  ok(mine.messages.length === 2 && mine.messages[1].sender === 'admin' && mine.conversation.unreadCountForResident === 0, 'ผู้พักเห็นคำตอบ');
  ok((await call('PATCH', `/api/chat/conversations/${c3.id}`, { token: A, body: { status: 'resolved' } })).data.status === 'resolved', 'ปิดเคสแชท');

  console.log('— ตั้งค่า + เปลี่ยนรหัสผ่าน');
  const st = (await call('GET', '/api/settings', { token: A })).data;
  ok(st.elecRate === 8 && st.waterRate === 18 && st.commonFee === 300, 'อ่านค่าตั้งค่า');
  await call('PUT', '/api/settings', { token: A, body: { ...st, elecRate: 10 } });
  const b2 = await call('POST', '/api/bills', { token: A, body: { roomNumber: '105', month: 'พฤศจิกายน 2568', rentAmount: 3500, elecPrev: 0, elecCurr: 10 } });
  ok(b2.data.elecUnitRate === 10 && b2.data.elecTotal === 100, 'เปลี่ยนอัตราไฟ มีผลกับบิลใหม่');
  await call('PUT', '/api/settings', { token: A, body: st });
  ok((await call('POST', '/api/auth/change-password', { token: T3, body: { currentPassword: 'ผิด', newPassword: 'newpassword1' } })).status === 400, 'เปลี่ยนรหัสผ่านโดยรหัสเดิมผิด -> 400');
  ok((await call('POST', '/api/auth/change-password', { token: T3, body: { currentPassword: '660000000003', newPassword: '123' } })).status === 400, 'รหัสผ่านใหม่สั้นเกินไป -> 400');
  await call('POST', '/api/auth/change-password', { token: T3, body: { currentPassword: '660000000003', newPassword: 'newpassword1' } });
  ok((await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000003', password: 'newpassword1' } })).status === 200, 'ล็อกอินด้วยรหัสผ่านใหม่ได้');
  const res3 = (await call('GET', '/api/residents', { token: A })).data.find(r => r.studentId === '660000000003');
  await call('POST', `/api/residents/${res3.id}/reset-password`, { token: A });
  ok((await call('POST', '/api/auth/resident/login', { body: { studentId: '660000000003', password: '660000000003' } })).status === 200, 'แอดมินรีเซ็ตรหัสผ่านกลับเป็นรหัสนักศึกษา');
  ok((await call('GET', '/api/nope', { token: A })).status === 404, 'เส้นทางที่ไม่มี -> 404 JSON');

  console.log(`\nผลรวม: ผ่าน ${pass} / ล้มเหลว ${fail}`);
  process.exit(fail ? 1 : 0);
};
run().catch((e) => { console.error(e); process.exit(1); });
