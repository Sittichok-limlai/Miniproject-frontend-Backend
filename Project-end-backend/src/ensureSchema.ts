import { config } from './config';
import { query, run } from './db';

const REPAIR_TICKET_EXTRA_COLUMNS: { name: string; definition: string }[] = [
  { name: 'book_no', definition: "VARCHAR(20) NOT NULL DEFAULT '121' AFTER id" },
  { name: 'contact_phone', definition: "VARCHAR(30) NOT NULL DEFAULT '' AFTER resident_name" },
  { name: 'repair_items', definition: 'JSON NULL AFTER description' },
  { name: 'preferred_date', definition: 'DATE NULL AFTER status' },
  { name: 'preferred_time', definition: "VARCHAR(50) NOT NULL DEFAULT '' AFTER preferred_date" },
  { name: 'entry_permission', definition: "ENUM('owner_open','staff_allowed') NOT NULL DEFAULT 'owner_open' AFTER preferred_time" },
  { name: 'received_by', definition: 'VARCHAR(150) NULL AFTER entry_permission' },
  { name: 'repair_visit_date', definition: 'DATE NULL AFTER technician' },
  { name: 'repair_result', definition: "ENUM('completed','incomplete') NULL AFTER repair_visit_date" },
  { name: 'incomplete_reason', definition: 'VARCHAR(100) NULL AFTER repair_result' },
];

const ADMIN_EXTRA_COLUMNS: { name: string; definition: string }[] = [
  { name: 'role', definition: "ENUM('admin','superadmin') NOT NULL DEFAULT 'admin' AFTER display_name" },
  { name: 'phone', definition: "VARCHAR(30) NOT NULL DEFAULT ''" },
  { name: 'email', definition: "VARCHAR(150) NOT NULL DEFAULT ''" },
  { name: 'account_status', definition: "ENUM('active','inactive') NOT NULL DEFAULT 'active'" },
];

// account_status = ระงับ/เปิดใช้งานบัญชี (คนละเรื่องกับ is_active ที่แปลว่า "ยังพักอยู่")
const RESIDENT_EXTRA_COLUMNS: { name: string; definition: string }[] = [
  { name: 'account_status', definition: "ENUM('active','inactive') NOT NULL DEFAULT 'active'" },
];

/** เพิ่มตารางและคอลัมน์ใหม่ให้ฐานข้อมูลเดิมโดยไม่ลบข้อมูลที่มีอยู่ */
export async function ensureSchema(): Promise<void> {
  await run(`
    CREATE TABLE IF NOT EXISTS dorm_bookings (
      id                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      booking_no            VARCHAR(30) NULL UNIQUE,
      resident_id           INT UNSIGNED NULL,
      student_id            VARCHAR(20) NOT NULL DEFAULT '',
      prefix                ENUM('นาย','นางสาว') NOT NULL DEFAULT 'นาย',
      first_name            VARCHAR(100) NOT NULL,
      last_name             VARCHAR(100) NOT NULL,
      age                   TINYINT UNSIGNED NOT NULL DEFAULT 19,
      religion              VARCHAR(50) NOT NULL DEFAULT 'พุทธ',
      year_level            TINYINT UNSIGNED NOT NULL DEFAULT 1,
      program_years         TINYINT UNSIGNED NOT NULL DEFAULT 4,
      faculty               VARCHAR(150) NOT NULL,
      department            VARCHAR(150) NOT NULL DEFAULT '',
      major                 VARCHAR(150) NOT NULL DEFAULT '',
      phone                 VARCHAR(30) NOT NULL,
      house_no              VARCHAR(50) NOT NULL DEFAULT '',
      moo                   VARCHAR(20) NOT NULL DEFAULT '',
      village               VARCHAR(100) NOT NULL DEFAULT '',
      soi                   VARCHAR(100) NOT NULL DEFAULT '',
      road                  VARCHAR(100) NOT NULL DEFAULT '',
      subdistrict           VARCHAR(100) NOT NULL DEFAULT '',
      district              VARCHAR(100) NOT NULL DEFAULT '',
      province              VARCHAR(100) NOT NULL DEFAULT '',
      postal_code           VARCHAR(10) NOT NULL DEFAULT '',
      occupancy_type        ENUM('single','shared') NOT NULL DEFAULT 'single',
      roommate_name         VARCHAR(150) NOT NULL DEFAULT '',
      is_renewal            TINYINT(1) NOT NULL DEFAULT 0,
      previous_room_number  VARCHAR(10) NOT NULL DEFAULT '',
      preferred_room_type   VARCHAR(100) NOT NULL DEFAULT 'ห้องปรับอากาศ',
      preferred_room_number VARCHAR(10) NOT NULL DEFAULT '',
      booking_fee           DECIMAL(10,2) NOT NULL DEFAULT 2800.00,
      slip_url              VARCHAR(255) NULL,
      agreed_terms          TINYINT(1) NOT NULL DEFAULT 1,
      status                ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
      assigned_room_id      INT UNSIGNED NULL,
      received_by           VARCHAR(150) NULL,
      received_at           DATETIME NULL,
      admin_note            VARCHAR(255) NULL,
      created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_bookings_status (status),
      INDEX idx_bookings_resident (resident_id),
      CONSTRAINT fk_bookings_resident FOREIGN KEY (resident_id) REFERENCES residents(id) ON DELETE SET NULL,
      CONSTRAINT fk_bookings_room FOREIGN KEY (assigned_room_id) REFERENCES rooms(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await addMissingColumns('repair_tickets', REPAIR_TICKET_EXTRA_COLUMNS);
  await addMissingColumns('admins', ADMIN_EXTRA_COLUMNS);
  await addMissingColumns('residents', RESIDENT_EXTRA_COLUMNS);

  // ต้องมี superadmin อย่างน้อย 1 คน: ถ้ายังไม่มี ให้แอดมินคนแรกเป็น superadmin
  const sup = await query("SELECT COUNT(*) AS c FROM admins WHERE role = 'superadmin'");
  if (Number(sup[0].c) === 0) {
    const first = await query('SELECT MIN(id) AS id FROM admins');
    if (first[0]?.id) await run("UPDATE admins SET role = 'superadmin' WHERE id = ?", [first[0].id]);
  }
}

async function addMissingColumns(table: string, cols: { name: string; definition: string }[]): Promise<void> {
  const rows = await query(
    'SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
    [config.db.database, table],
  );
  const existing = new Set(rows.map((r) => String(r.COLUMN_NAME)));
  for (const col of cols) {
    if (!existing.has(col.name)) await run(`ALTER TABLE ${table} ADD COLUMN ${col.name} ${col.definition}`);
  }
}
