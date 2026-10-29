import "./env.js";
import mysql, { type PoolConnection } from "mysql2/promise";
export const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "Pastry_menu",
  connectionLimit: 10,
  supportBigNumbers: true,
  bigNumberStrings: true,
  timezone: "Z",
});
export type DB = typeof pool | PoolConnection;
export async function rows(
  db: DB,
  sql: string,
  params: unknown[] = [],
): Promise<any[]> {
  const [result] = await db.query(sql, params);
  return result as any[];
}
export async function run(
  db: DB,
  sql: string,
  params: any[] = [],
): Promise<any> {
  const [result] = await db.execute(sql, params);
  return result;
}
export async function transaction<T>(
  fn: (db: PoolConnection) => Promise<T>,
): Promise<T> {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const result = await fn(db);
    await db.commit();
    return result;
  } catch (e) {
    await db.rollback();
    throw e;
  } finally {
    db.release();
  }
}
export function storeId() {
  const id = process.env.ESTABELECIMENTO_ID;
  if (!id || !/^\d+$/.test(id))
    throw new Error("Configure ESTABELECIMENTO_ID no backend/.env.");
  return id;
}
