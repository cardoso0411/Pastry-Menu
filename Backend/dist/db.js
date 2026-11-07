import "./env.js";
import mysql from "mysql2/promise";
import { AsyncLocalStorage } from "node:async_hooks";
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
const selectedStore = new AsyncLocalStorage();
export const currentStore = () => selectedStore.getStore();
export const selectStore = async (req, _res, next) => {
    try {
        const slug = String(req.params.slug || "");
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
            return next();
        const [store] = await rows(pool, "SELECT id,identificador_url slug FROM estabelecimentos WHERE identificador_url=? AND ativo=1", [slug]);
        if (!store)
            return next();
        selectedStore.run({ id: String(store.id), slug }, next);
    }
    catch (error) {
        next(error);
    }
};
export async function rows(db, sql, params = []) {
    const [result] = await db.query(sql, params);
    return result;
}
export async function run(db, sql, params = []) {
    const [result] = await db.execute(sql, params);
    return result;
}
export async function transaction(fn) {
    const db = await pool.getConnection();
    try {
        await db.beginTransaction();
        const result = await fn(db);
        await db.commit();
        return result;
    }
    catch (e) {
        await db.rollback();
        throw e;
    }
    finally {
        db.release();
    }
}
export function storeId() {
    const id = selectedStore.getStore()?.id || process.env.ESTABELECIMENTO_ID;
    if (!id || !/^\d+$/.test(id))
        throw new Error("Configure ESTABELECIMENTO_ID no backend/.env.");
    return id;
}
