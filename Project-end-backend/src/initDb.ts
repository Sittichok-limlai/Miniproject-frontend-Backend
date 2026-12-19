// สร้างฐานข้อมูล (ถ้ายังไม่มี) แล้วสร้างตารางจาก schema.sql :  npm run db:init
import fs from 'fs';
import mysql from 'mysql2/promise';
import path from 'path';
import { config } from './config';

async function main() {
  const { database, ...conn } = config.db;
  const c = await mysql.createConnection({ ...conn, multipleStatements: true, charset: 'utf8mb4' });
  await c.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await c.query(`USE \`${database}\``);
  await c.query(fs.readFileSync(path.resolve(__dirname, '../schema.sql'), 'utf8'));
  await c.end();
  console.log(`✅ สร้างฐานข้อมูล "${database}" และตารางเรียบร้อย`);
}
main().catch((e) => {
  console.error('❌ สร้างฐานข้อมูลไม่สำเร็จ:', e.code ?? '', e.message);
  process.exit(1);
});
