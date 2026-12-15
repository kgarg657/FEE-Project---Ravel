import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

export const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD === 'YOUR_MYSQL_PASSWORD' ? '' : (process.env.DB_PASSWORD || ''),
  database: process.env.DB_NAME || 'ravel_db_2',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  allowPublicKeyRetrieval: true,
};

export const pool = mysql.createPool(dbConfig);

/**
 * Run a callback inside an atomic MySQL transaction with automatic COMMIT / ROLLBACK.
 */
export async function withTransaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Append an entry to audit_log using either a pool or transaction connection.
 */
export async function logAudit(executor, action, targetId) {
  await executor.query(
    'INSERT INTO audit_log (action, target_id) VALUES (?, ?)',
    [String(action).slice(0, 100), String(targetId).slice(0, 64)]
  );
}
