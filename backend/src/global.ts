import { Router, type Request, type Response, type NextFunction } from "express";
import { OAuth2Client } from "google-auth-library";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { pool, rows, run, transaction } from "./db.js";
import { AppError } from "./domain.js";
import { hash } from "./auth.js";

export const global = Router();
type Account = { accountId: string; name: string; email: string; phone: string | null; platformAdmin: boolean };
declare global { namespace Express { interface Request { account?: Account } } }
export async function identifyAccount(req: Request, _res: Response, next: NextFunction) {
  try {
    if (req.cookies.global_session) {
      const [a] = await rows(pool, "SELECT a.id accountId,a.nome name,a.email,a.celular phone FROM sessoes_globais s JOIN contas a ON a.id=s.conta_id WHERE s.token_hash=? AND s.expira_em>UTC_TIMESTAMP()", [hash(req.cookies.global_session)]);
      if (a) req.account = { ...a, accountId: String(a.accountId), platformAdmin: a.email === process.env.PLATFORM_ADMIN_EMAIL?.trim().toLowerCase() };
    }
    next();
  } catch (e) { next(e); }
}
const requireAccount = (req: Request, _res: Response, next: NextFunction) => req.account ? next() : next(new AppError(401, "Entre com Google."));
const requirePlatform = (req: Request, _res: Response, next: NextFunction) => req.account?.platformAdmin ? next() : next(new AppError(403, "Acesso restrito à plataforma."));
global.use(identifyAccount);
global.get("/auth/config", (_req, res) => res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || null }));
global.get("/auth/me", (req, res) => res.json(req.account || null));
global.post("/auth/google", async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) throw new AppError(503, "Login Google não configurado.");
  const { credential } = z.object({ credential: z.string().min(1).max(10000) }).parse(req.body);
  let payload;
  try { payload = (await new OAuth2Client(process.env.GOOGLE_CLIENT_ID).verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID })).getPayload(); }
  catch { throw new AppError(401, "Credencial Google inválida ou expirada."); }
  if (!payload?.sub || !payload.email || !payload.email_verified) throw new AppError(401, "Use uma conta Google com e-mail verificado.");
  const email = payload.email.toLowerCase(), token = randomBytes(32).toString("hex");
  await transaction(async db => {
    await run(db, "INSERT INTO contas (google_sub,nome,email) VALUES (?,?,?) ON DUPLICATE KEY UPDATE nome=VALUES(nome),email=VALUES(email)", [payload.sub, (payload.name || email).slice(0, 160), email]);
    const [account] = await rows(db, "SELECT id FROM contas WHERE google_sub=?", [payload.sub]);
    if (req.cookies.global_session) await run(db, "DELETE FROM sessoes_globais WHERE token_hash=?", [hash(req.cookies.global_session)]);
    await run(db, "INSERT INTO sessoes_globais (token_hash,conta_id,expira_em) VALUES (?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 7 DAY))", [hash(token), account.id]);
  });
  res.cookie("global_session", token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 7 * 86400000, path: "/" }).json({ ok: true });
});
global.post("/auth/logout", async (req, res) => {
  if (req.cookies.global_session) await run(pool, "DELETE FROM sessoes_globais WHERE token_hash=?", [hash(req.cookies.global_session)]);
  res.clearCookie("global_session", { path: "/" }).json({ ok: true });
});
global.patch("/auth/profile", requireAccount, async (req, res) => {
  const d = z.object({ name: z.string().trim().min(2).max(160), phone: z.string().regex(/^\d{11}$/) }).parse(req.body);
  await run(pool, "UPDATE contas SET nome=?,celular=? WHERE id=?", [d.name, d.phone, req.account!.accountId]);
  await run(pool, "UPDATE clientes SET nome=?,celular=? WHERE google_sub=(SELECT google_sub FROM contas WHERE id=?)", [d.name, d.phone, req.account!.accountId]);
  res.json({ ok: true });
});
global.post("/auth/delete", requireAccount, async (req, res) => {
  const [linked] = await rows(pool, "SELECT COUNT(*) n FROM clientes c JOIN contas a ON a.google_sub=c.google_sub JOIN pedidos p ON p.cliente_id=c.id AND p.estabelecimento_id=c.estabelecimento_id WHERE a.id=?", [req.account!.accountId]);
  if (Number(linked.n)) throw new AppError(409, "A conta possui pedidos que devem ser preservados. Solicite a exclusão à administração.");
  await transaction(async db => {
    await run(db, "DELETE FROM favoritos WHERE conta_id=?", [req.account!.accountId]);
    await run(db, "DELETE FROM sessoes_globais WHERE conta_id=?", [req.account!.accountId]);
    await run(db, "DELETE FROM clientes WHERE google_sub=(SELECT google_sub FROM contas WHERE id=?)", [req.account!.accountId]);
    await run(db, "DELETE FROM contas WHERE id=?", [req.account!.accountId]);
  });
  res.clearCookie("global_session", { path: "/" }).json({ ok: true });
});
global.get("/favorites", requireAccount, async (req, res) => res.json(await rows(pool, "SELECT e.identificador_url slug FROM favoritos f JOIN estabelecimentos e ON e.id=f.estabelecimento_id WHERE f.conta_id=?", [req.account!.accountId])));
global.post("/favorites/:slug", requireAccount, async (req, res) => {
  const [s] = await rows(pool, "SELECT id FROM estabelecimentos WHERE identificador_url=? AND ativo=1", [req.params.slug]);
  if (!s) throw new AppError(404, "Loja não encontrada.");
  await run(pool, "INSERT IGNORE INTO favoritos (conta_id,estabelecimento_id) VALUES (?,?)", [req.account!.accountId, s.id]);
  res.json({ ok: true });
});
global.delete("/favorites/:slug", requireAccount, async (req, res) => {
  await run(pool, "DELETE f FROM favoritos f JOIN estabelecimentos e ON e.id=f.estabelecimento_id WHERE f.conta_id=? AND e.identificador_url=?", [req.account!.accountId, req.params.slug]);
  res.json({ ok: true });
});
global.get("/platform/stores", requirePlatform, async (_req, res) => res.json(await rows(pool, "SELECT id,nome,identificador_url,ativo,recomendada FROM estabelecimentos ORDER BY id DESC")));
global.patch("/platform/stores/:id", requirePlatform, async (req, res) => {
  const d = z.object({ recommended: z.boolean().optional(), active: z.boolean().optional() }).parse(req.body);
  if (d.recommended === undefined && d.active === undefined) throw new AppError(400, "Nenhuma alteração informada.");
  const [current] = await rows(pool, "SELECT recomendada,ativo FROM estabelecimentos WHERE id=?", [req.params.id]);
  if (!current) throw new AppError(404, "Loja não encontrada.");
  await run(pool, "UPDATE estabelecimentos SET recomendada=?,ativo=? WHERE id=?", [d.recommended === undefined ? current.recomendada : d.recommended, d.active === undefined ? current.ativo : d.active, req.params.id]);
  res.json({ ok: true });
});
global.post("/platform/stores", requirePlatform, async (req, res) => {
  const d = z.object({ name: z.string().trim().min(2).max(160), slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(180), ownerEmail: z.email().transform(v => v.toLowerCase()) }).parse(req.body);
  const id = await transaction(async db => {
    const store = await run(db, "INSERT INTO estabelecimentos (nome,identificador_url) VALUES (?,?)", [d.name, d.slug]);
    await run(db, "INSERT INTO usuarios (estabelecimento_id,nome,email,funcao,ativo) VALUES (?,?,?,?,1)", [String(store.insertId), d.name, d.ownerEmail, "proprietario"]);
    return String(store.insertId);
  });
  res.status(201).json({ id, slug: d.slug });
});
