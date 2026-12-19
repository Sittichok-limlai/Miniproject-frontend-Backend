import mysql, { Pool, PoolConnection, ResultSetHeader } from 'mysql2/promise';
import { config } from './config';

export type Row = Record<string, any>;
export type Db = Pool | PoolConnection;

export const pool = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  decimalNumbers: true, // DECIMAL -> number (ไม่ใช่ string)
  dateStrings: true, //    DATE/DATETIME -> string ไม่แปลงเขตเวลาเอง
});

// ให้ NOW() / CURRENT_TIMESTAMP เป็นเวลาไทยเสมอ ไม่ว่าเซิร์ฟเวอร์ MySQL ตั้งเขตเวลาอะไร
pool.pool.on('connection', (c) => {
  c.query("SET time_zone = '+07:00'");
});

export async function query(sql: string, params: any[] = [], db: Db = pool): Promise<Row[]> {
  const [rows] = await (db as Pool).query(sql, params);
  return rows as Row[];
}

export async function run(sql: string, params: any[] = [], db: Db = pool): Promise<ResultSetHeader> {
  const [res] = await (db as Pool).query(sql, params);
  return res as ResultSetHeader;
}

export async function one(sql: string, params: any[] = [], db: Db = pool): Promise<Row | undefined> {
  return (await query(sql, params, db))[0];
}

export async function tx<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
