import mysql from 'mysql2/promise';
import { env } from '../config/env';

export const pool = mysql.createPool({
  host: env.DB.HOST,
  port: env.DB.PORT,
  user: env.DB.USER,
  password: env.DB.PASSWORD,
  database: env.DB.NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  timezone: '+07:00',
  charset: 'utf8mb4',
  dateStrings: true,
});

export async function testDbConnection(): Promise<boolean> {
  try {
    const connection = await pool.getConnection();
    console.log(`[Database] Kết nối MySQL thành công tới database: ${env.DB.NAME} (${env.DB.HOST}:${env.DB.PORT})`);
    connection.release();
    return true;
  } catch (error: any) {
    console.warn(`[Database Warning] Chưa thể kết nối MySQL (${error.message}). Server vẫn khởi chạy, vui lòng kiểm tra MySQL và database: ${env.DB.NAME}`);
    return false;
  }
}

export async function query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const [rows] = await pool.execute(sql, params);
  return rows as T[];
}
