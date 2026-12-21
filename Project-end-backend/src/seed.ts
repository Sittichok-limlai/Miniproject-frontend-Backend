// ใส่ข้อมูลตัวอย่าง (ห้อง 120 ห้อง, ผู้พัก 8 คน ฯลฯ) :  npm run seed
// ถ้ามีข้อมูลอยู่แล้วจะไม่ทำอะไร ใช้  npm run seed -- --reset  เพื่อล้างแล้วใส่ใหม่ (ข้อมูลเดิมหายทั้งหมด!)
import bcrypt from 'bcryptjs';
import { one, pool, run } from './db';

const MONTH_FEB = 'กุมภาพันธ์ 2569';
const MONTH_JAN = 'มกราคม 2569';
const ELEC = 8;
const WATER = 18;
const COMMON = 300;

const residents = [
  { sid: '660000000001', name: 'สมชาย ใจดี',        g: 'ชาย',  fac: 'วิศวกรรมศาสตร์',            room: '101' },
  { sid: '660000000002', name: 'สมหญิง รักเรียน',    g: 'หญิง', fac: 'บริหารธุรกิจ',              room: '102' },
  { sid: '660000000003', name: 'ธนากร มั่นคง',       g: 'ชาย',  fac: 'วิทยาศาสตร์และเทคโนโลยี',    room: '103' },
  { sid: '660000000004', name: 'พิมพ์ชนก สุขใจ',     g: 'หญิง', fac: 'ศิลปศาสตร์',                room: '105' },
  { sid: '660000000005', name: 'กิตติพงษ์ แสงทอง',   g: 'ชาย',  fac: 'วิศวกรรมศาสตร์',            room: '201' },
  { sid: '660000000006', name: 'ปวีณา ดวงดี',        g: 'หญิง', fac: 'เทคโนโลยีคหกรรมศาสตร์',     room: '202' },
  { sid: '660000000007', name: 'อนุชา พงษ์ไพร',      g: 'ชาย',  fac: 'บริหารธุรกิจ',              room: '205' },
  { sid: '660000000008', name: 'ณัฐธิดา เจริญสุข',   g: 'หญิง', fac: 'วิทยาศาสตร์และเทคโนโลยี',    room: '301' },
];

async function main() {
  const reset = process.argv.includes('--reset');
  const existing = (await one('SELECT COUNT(*) AS c FROM rooms'))!.c;
  if (existing > 0 && !reset) {
    console.log('ℹ️  มีข้อมูลในฐานข้อมูลแล้ว จึงไม่ได้ใส่ข้อมูลตัวอย่าง (ใช้ npm run seed -- --reset เพื่อล้างแล้วใส่ใหม่)');
    return;
  }
  if (reset) {
    await run('SET FOREIGN_KEY_CHECKS = 0');
    for (const t of ['dorm_bookings', 'chat_messages', 'chat_conversations', 'notice_reads', 'notices', 'parcels',
      'repair_tickets', 'bills', 'residents', 'rooms', 'admins']) await run(`TRUNCATE TABLE ${t}`);
    await run('SET FOREIGN_KEY_CHECKS = 1');
  }

  // ----- แอดมิน -----
  const adminPw = process.env.SEED_ADMIN_PASSWORD || 'admin1234';
  await run("INSERT INTO admins (username, password_hash, display_name, role) VALUES (?, ?, ?, 'superadmin')",
    ['admin.niva', await bcrypt.hash(adminPw, 10), 'เจ้าหน้าที่หอพัก']);

  // ----- ห้อง 120 ห้อง (4 ชั้น x 30) -----
  const rooms: any[][] = [];
  for (let floor = 1; floor <= 4; floor++) {
    for (let n = 1; n <= 30; n++) {
      const no = `${floor}${String(n).padStart(2, '0')}`;
      const [type, price, ac] =
        n % 10 === 0 ? ['ห้องสตูดิโอ (VIP)', 5500, 1]
        : n % 3 === 0 ? ['เตียงคู่ (Deluxe)', 4200, 1]
        : ['เตียงเดี่ยว (Standard)', 3500, n % 2 === 0 ? 1 : 0];
      rooms.push([no, floor, 'A', type, price, 'vacant', ac]);
    }
  }
  await run('INSERT INTO rooms (room_number, floor, building, type, price, status, air_conditioner) VALUES ?', [rooms]);
  await run("UPDATE rooms SET status = 'cleaning' WHERE room_number = '104'");
  await run("UPDATE rooms SET status = 'maintenance' WHERE room_number = '204'");

  // ----- ผู้พัก (รหัสผ่านเริ่มต้น = รหัสนักศึกษา) -----
  const roomId: Record<string, number> = {};
  for (const r of await pool.query('SELECT id, room_number FROM rooms').then(([x]) => x as any[])) roomId[r.room_number] = r.id;
  const resId: Record<string, number> = {};
  for (const [i, r] of residents.entries()) {
    const res = await run(
      `INSERT INTO residents (student_id, password_hash, name, gender, faculty, room_id, phone, email,
         check_in_date, contract_end_date, emergency_contact)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, '2025-06-01', '2026-05-31', ?)`,
      [r.sid, await bcrypt.hash(r.sid, 10), r.name, r.g, r.fac, roomId[r.room],
       `081-000-000${i + 1}`, `student${i + 1}@example.com`, `ผู้ปกครองของ${r.name} (089-000-000${i + 1})`]);
    resId[r.room] = res.insertId;
    await run("UPDATE rooms SET status = 'occupied' WHERE id = ?", [roomId[r.room]]);
  }

  // ----- บิล -----
  const price: Record<string, number> = {};
  for (const r of await pool.query('SELECT room_number, price FROM rooms').then(([x]) => x as any[])) price[r.room_number] = r.price;
  const bill = (room: string, month: string, status: string, w: [number, number], e: [number, number], paidDaysAgo?: number) => {
    const water = (w[1] - w[0]) * WATER;
    const elec = (e[1] - e[0]) * ELEC;
    const name = residents.find((r) => r.room === room)!.name;
    return run(
      `INSERT INTO bills (room_id, resident_id, resident_name, bill_month, rent_amount, water_prev, water_curr,
         water_unit_rate, water_total, elec_prev, elec_curr, elec_unit_rate, elec_total, common_fee, grand_total,
         status, paid_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${paidDaysAgo === undefined ? 'NULL' : `NOW() - INTERVAL ${paidDaysAgo} DAY`})`,
      [roomId[room], resId[room], name, month, price[room], w[0], w[1], WATER, water, e[0], e[1], ELEC, elec,
       COMMON, price[room] + water + elec + COMMON, status]);
  };
  await bill('101', MONTH_JAN, 'paid', [100, 108], [500, 560], 40);
  await bill('102', MONTH_JAN, 'paid', [90, 97], [420, 470], 41);
  await bill('101', MONTH_FEB, 'paid', [108, 115], [560, 615], 10);
  await bill('102', MONTH_FEB, 'pending_verification', [97, 105], [470, 530], 1);
  await bill('103', MONTH_FEB, 'unpaid', [60, 66], [300, 352]);
  await bill('105', MONTH_FEB, 'overdue', [75, 83], [610, 690]);

  // ----- แจ้งซ่อม -----
  const repair = async (
    room: string,
    cat: string,
    title: string,
    desc: string,
    pri: string,
    status: string,
    tech: string | null,
    daysAgo: number,
    done: boolean,
    extra: {
      items?: string[];
      preferredDate?: string;
      preferredTime?: string;
      entryPermission?: 'owner_open' | 'staff_allowed';
      receivedBy?: string | null;
      repairResult?: 'completed' | 'incomplete' | null;
    } = {},
  ) => {
    const phone = `081-000-000${residents.findIndex((x) => x.room === room) + 1}`;
    const r = await run(
      `INSERT INTO repair_tickets (
         book_no, room_id, resident_id, resident_name, contact_phone, category, title, description, repair_items, priority,
         status, preferred_date, preferred_time, entry_permission, received_by, technician,
         repair_visit_date, repair_result, reported_at, completed_at
       )
       VALUES ('121', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${done ? 'CURDATE() - INTERVAL 1 DAY' : 'NULL'}, ?, NOW() - INTERVAL ? DAY, ${done ? 'NOW() - INTERVAL 1 DAY' : 'NULL'})`,
      [
        roomId[room],
        resId[room],
        residents.find((x) => x.room === room)!.name,
        phone,
        cat,
        title,
        desc,
        JSON.stringify(extra.items ?? [title]),
        pri,
        status,
        extra.preferredDate ?? null,
        extra.preferredTime ?? '13:00 - 16:00 น.',
        extra.entryPermission ?? 'owner_open',
        extra.receivedBy ?? null,
        tech,
        extra.repairResult ?? (done ? 'completed' : null),
        daysAgo,
      ],
    );
    await run('UPDATE repair_tickets SET ticket_no = ? WHERE id = ?', [`RP-${String(r.insertId).padStart(5, '0')}`, r.insertId]);
  };
  await repair('101', 'เครื่องปรับอากาศ', 'แอร์ไม่เย็น มีน้ำหยด', 'เปิดแล้วลมออกแต่ไม่เย็น และมีน้ำหยดลงพื้น', 'ปกติ', 'in_progress', 'ช่างสมศักดิ์', 2, false, {
    items: ['แอร์ไม่เย็น มีน้ำหยดลงพื้น', 'ล้างแผ่นกรองแอร์'],
    entryPermission: 'staff_allowed',
    receivedBy: 'เจ้าหน้าที่หอพัก',
  });
  await repair('102', 'ระบบประปา/ห้องน้ำ', 'ก๊อกน้ำอ่างล้างหน้ารั่ว', 'น้ำหยดตลอดเวลาแม้ปิดสนิทแล้ว', 'ด่วนมาก', 'pending', null, 0, false, {
    items: ['ก๊อกน้ำอ่างล้างหน้ารั่วซึม'],
    entryPermission: 'owner_open',
  });
  await repair('103', 'อินเทอร์เน็ต', 'Wi-Fi ในห้องช้ามาก', 'สัญญาณขาดๆ หายๆ ตั้งแต่เมื่อวาน', 'รอได้', 'completed', 'ช่างวิชัย', 5, true, {
    items: ['สัญญาณ Wi-Fi ในห้องหลุดบ่อย'],
    entryPermission: 'staff_allowed',
    receivedBy: 'เจ้าหน้าที่หอพัก',
    repairResult: 'completed',
  });
  await repair('201', 'ระบบไฟฟ้า/ไฟส่องสว่าง', 'หลอดไฟห้องน้ำขาด', 'หลอดไฟในห้องน้ำไม่ติด', 'ปกติ', 'pending', null, 1, false, {
    items: ['หลอดไฟห้องน้ำไม่ติด'],
    entryPermission: 'owner_open',
  });

  // ----- ใบจองหอพักตัวอย่าง -----
  const bk1 = await run(
    `INSERT INTO dorm_bookings (
       resident_id, student_id, prefix, first_name, last_name, age, religion, year_level, program_years,
       faculty, department, major, phone, house_no, moo, village, soi, road, subdistrict, district, province, postal_code,
       occupancy_type, roommate_name, is_renewal, previous_room_number, preferred_room_type, preferred_room_number,
       booking_fee, agreed_terms, status
     ) VALUES (
       ?, '660000000001', 'นาย', 'สมชาย', 'ใจดี', 20, 'พุทธ', 2, 4,
       'วิศวกรรมศาสตร์', 'วิศวกรรมคอมพิวเตอร์', 'วิศวกรรมคอมพิวเตอร์', '081-000-0001',
       '99/12', '3', 'พฤกษา 12', '-', 'รังสิต-นครนายก', 'คลองหก', 'คลองหลวง', 'ปทุมธานี', '12110',
       'shared', 'นายกิตติพงษ์ แสงทอง', 1, '101', 'ห้องปรับอากาศ', '101',
       2800.00, 1, 'pending'
     )`,
    [resId['101']],
  );
  await run('UPDATE dorm_bookings SET booking_no = ? WHERE id = ?', [`BK-${String(bk1.insertId).padStart(5, '0')}`, bk1.insertId]);

  // ----- พัสดุ -----
  const parcel = (room: string, carrier: string, trk: string, status: string, days: number) =>
    run(`INSERT INTO parcels (room_id, carrier, tracking_number, status, arrived_at, picked_up_at)
         VALUES (?, ?, ?, ?, NOW() - INTERVAL ? DAY, ${status === 'picked_up' ? 'NOW() - INTERVAL 1 DAY' : 'NULL'})`,
      [roomId[room], carrier, trk, status, days]);
  await parcel('101', 'Flash Express', 'TH0000000001', 'ready_for_pickup', 0);
  await parcel('102', 'Kerry Express', 'KE0000000002', 'ready_for_pickup', 1);
  await parcel('101', 'ไปรษณีย์ไทย', 'EP0000000003', 'picked_up', 4);

  // ----- ประกาศ -----
  await run(`INSERT INTO notices (title, type, target, total_recipients, sent_at) VALUES
    ('แจ้งตัดน้ำชั่วคราว วันเสาร์ 09:00-12:00 น. เพื่อซ่อมบำรุงท่อประปา', 'ประกาศซ่อมบำรุง', 'ทั้งหมด', ${residents.length}, NOW() - INTERVAL 3 DAY),
    ('กรุณาชำระค่าเช่าและค่าสาธารณูปโภคภายในวันที่ 5 ของเดือน', 'แจ้งเตือนบิล', 'ทั้งหมด', ${residents.length}, NOW() - INTERVAL 6 DAY),
    ('ขอความร่วมมือไม่ใช้เสียงดังหลัง 22:00 น. ช่วงสอบ', 'ทั่วไป', 'ชั้น 1-4', ${residents.length}, NOW() - INTERVAL 9 DAY)`);
  await run('INSERT INTO notice_reads (notice_id, resident_id) SELECT n.id, ? FROM notices n WHERE n.type = ?', [resId['101'], 'แจ้งเตือนบิล']);

  // ----- แชท -----
  const conv = await run("INSERT INTO chat_conversations (resident_id, category, last_message, last_time, unread_count_admin) VALUES (?, 'แจ้งซ่อม', 'ช่างจะเข้าไปช่วงบ่ายนี้ครับ', NOW(), 1)", [resId['101']]);
  await run(
    `INSERT INTO chat_messages (conversation_id, sender, sender_name, text, category, is_read, created_at) VALUES
     (?, 'resident', ?, 'สวัสดีครับ แอร์ห้อง 101 ไม่เย็นครับ', 'repair', 1, NOW() - INTERVAL 30 MINUTE),
     (?, 'admin', 'เจ้าหน้าที่หอพัก', 'รับเรื่องแล้วครับ จะให้ช่างเข้าไปตรวจสอบ', NULL, 1, NOW() - INTERVAL 20 MINUTE),
     (?, 'admin', 'เจ้าหน้าที่หอพัก', 'ช่างจะเข้าไปช่วงบ่ายนี้ครับ', NULL, 0, NOW())`,
    [conv.insertId, residents[0].name, conv.insertId, conv.insertId]);

  console.log('✅ ใส่ข้อมูลตัวอย่างเรียบร้อย');
  console.log('   แอดมิน : admin.niva / ' + adminPw);
  console.log('   ผู้พัก  : รหัสนักศึกษา 660000000001 (รหัสผ่านเริ่มต้น = รหัสนักศึกษา) ... ถึง 660000000008');
}
main().catch((e) => { console.error('❌ seed ไม่สำเร็จ:', e.message); process.exitCode = 1; }).finally(() => pool.end());
