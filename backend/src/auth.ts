import {
  Router,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { randomBytes, createHash } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { z } from "zod";
import { pool, rows, run, storeId, transaction } from "./db.js";
import { AppError } from "./domain.js";
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export type Identity = {
  accountId?: string;
  platformAdmin?: boolean;
  clientId: string;
  staffId: string | null;
  role: string | null;
  name: string;
  email: string;
  phone: string | null;
};
declare global {
  namespace Express {
    interface Request {
      identity?: Identity;
    }
  }
}
export async function identify(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    if (req.cookies.global_session) {
      const [account] = await rows(pool, `SELECT a.id accountId,a.google_sub,a.nome name,a.email,a.celular phone FROM sessoes_globais s JOIN contas a ON a.id=s.conta_id WHERE s.token_hash=? AND s.expira_em>UTC_TIMESTAMP()`, [hash(req.cookies.global_session)]);
      if (account) {
        const sid = storeId();
        await run(pool, "INSERT INTO clientes (estabelecimento_id,google_sub,nome,email,celular) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE email=VALUES(email)", [sid, account.google_sub, account.name, account.email, account.phone]);
        if (sid === process.env.ESTABELECIMENTO_ID && account.email === process.env.OWNER_EMAIL?.trim().toLowerCase()) {
          const [owner] = await rows(pool, "SELECT id FROM usuarios WHERE estabelecimento_id=? AND funcao='proprietario' LIMIT 1", [sid]);
          if (!owner) await run(pool, "INSERT IGNORE INTO usuarios (estabelecimento_id,nome,email,google_sub,funcao) VALUES (?,?,?,?,'proprietario')", [sid, account.name, account.email, account.google_sub]);
        }
        const [client] = await rows(pool, "SELECT id FROM clientes WHERE estabelecimento_id=? AND google_sub=?", [sid, account.google_sub]);
        const [staff] = await rows(pool, "SELECT id staffId,funcao role FROM usuarios WHERE estabelecimento_id=? AND ativo=1 AND (google_sub=? OR email=?) LIMIT 1", [sid, account.google_sub, account.email]);
        req.identity = { accountId: String(account.accountId), platformAdmin: account.email === process.env.PLATFORM_ADMIN_EMAIL?.trim().toLowerCase(), clientId: String(client.id), staffId: staff?.staffId || null, role: staff?.role || null, name: account.name, email: account.email, phone: account.phone };
        return next();
      }
    }
    if (req.cookies.session) {
      const [s] = await rows(
        pool,
        `SELECT c.id clientId,c.nome name,c.email,c.celular phone,u.id staffId,u.funcao role,u.ativo staffActive FROM sessoes s JOIN clientes c ON c.id=s.cliente_id LEFT JOIN usuarios u ON u.id=s.usuario_id WHERE s.token_hash=? AND s.estabelecimento_id=? AND s.expira_em>UTC_TIMESTAMP()`,
        [hash(req.cookies.session), storeId()],
      );
      if (s)
        req.identity = {
          ...s,
          staffId: s.staffActive ? s.staffId : null,
          role: s.staffActive ? s.role : null,
        };
    }
    next();
  } catch (e) {
    next(e);
  }
}
export function requireClient(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  if (!req.identity)
    return next(
      new AppError(401, "Entre com sua conta Google para continuar."),
    );
  next();
}
export function requireStaff(req: Request, _res: Response, next: NextFunction) {
  if (!req.identity?.staffId)
    return next(new AppError(403, "Acesso restrito à equipe."));
  next();
}
export function requireManager(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  if (!["proprietario", "gerente"].includes(req.identity?.role || ""))
    return next(new AppError(403, "Acesso restrito à gerência."));
  next();
}
export const auth = Router();
auth.get("/config", (_req, res) =>
  res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || null }),
);
auth.get("/me", (req, res) => res.json(req.identity || null));
auth.post("/google", async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID)
    throw new AppError(503, "Login Google ainda não configurado.");
  const { credential } = z
    .object({ credential: z.string().min(1).max(10000) })
    .parse(req.body);
  let payload;
  try {
    payload = (
      await new OAuth2Client(process.env.GOOGLE_CLIENT_ID).verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      })
    ).getPayload();
  } catch {
    throw new AppError(401, "Credencial Google inválida ou expirada.");
  }
  if (!payload?.sub || !payload.email || !payload.email_verified)
    throw new AppError(401, "Utilize uma conta Google com e-mail verificado.");
  const sid = storeId(),
    email = payload.email.toLowerCase(),
    sub = payload.sub,
    name = (payload.name || email).slice(0, 160);
  const token = randomBytes(32).toString("hex");
  await transaction(async (db) => {
    const [store] = await rows(
      db,
      "SELECT id FROM estabelecimentos WHERE id=? AND ativo=1 FOR UPDATE",
      [sid],
    );
    if (!store)
      throw new AppError(503, "Estabelecimento não configurado ou inativo.");
    await run(
      db,
      "INSERT INTO clientes (estabelecimento_id,google_sub,nome,email) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE email=VALUES(email)",
      [sid, sub, name, email],
    );
    const [client] = await rows(
      db,
      "SELECT id FROM clientes WHERE estabelecimento_id=? AND google_sub=?",
      [sid, sub],
    );
    let [staff] = await rows(
      db,
      "SELECT * FROM usuarios WHERE estabelecimento_id=? AND (google_sub=? OR email=?) FOR UPDATE",
      [sid, sub, email],
    );
    const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
    if (!staff && ownerEmail && email === ownerEmail) {
      const [owner] = await rows(
        db,
        "SELECT id FROM usuarios WHERE estabelecimento_id=? AND funcao='proprietario' LIMIT 1",
        [sid],
      );
      if (owner)
        throw new AppError(
          409,
          "Já existe proprietário cadastrado. Configure o e-mail desse usuário para vincular o Google.",
        );
      await run(
        db,
        "INSERT INTO usuarios (estabelecimento_id,nome,email,google_sub,funcao) VALUES (?,?,?,?,'proprietario')",
        [sid, name, email, sub],
      );
      [staff] = await rows(
        db,
        "SELECT * FROM usuarios WHERE estabelecimento_id=? AND google_sub=?",
        [sid, sub],
      );
    }
    if (staff && staff.google_sub && staff.google_sub !== sub)
      throw new AppError(
        403,
        "Identidade Google diferente da vinculada à equipe.",
      );
    if (staff?.ativo && !staff.google_sub)
      await run(
        db,
        "UPDATE usuarios SET google_sub=? WHERE id=? AND estabelecimento_id=?",
        [sub, staff.id, sid],
      );
    await run(db, "DELETE FROM sessoes WHERE expira_em<=UTC_TIMESTAMP()");
    if (req.cookies.session)
      await run(db, "DELETE FROM sessoes WHERE token_hash=?", [
        hash(req.cookies.session),
      ]);
    await run(
      db,
      "INSERT INTO sessoes (token_hash,cliente_id,usuario_id,estabelecimento_id,expira_em) VALUES (?,?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 7 DAY))",
      [hash(token), client.id, staff?.ativo ? staff.id : null, sid],
    );
  });
  res
    .cookie("session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 86400000,
      path: "/",
    })
    .json({ ok: true });
});
auth.post("/logout", async (req, res) => {
  if (req.cookies.global_session)
    await run(pool, "DELETE FROM sessoes_globais WHERE token_hash=?", [hash(req.cookies.global_session)]);
  if (req.cookies.session)
    await run(pool, "DELETE FROM sessoes WHERE token_hash=?", [
      hash(req.cookies.session),
    ]);
  res.clearCookie("session", { path: "/" }).clearCookie("global_session", { path: "/" }).json({ ok: true });
});
auth.patch("/profile", requireClient, async (req, res) => {
  const data = z
    .object({
      name: z.string().trim().min(2).max(160),
      phone: z.string().regex(/^\d{11}$/),
    })
    .parse(req.body);
  await run(
    pool,
    "UPDATE clientes SET nome=?,celular=? WHERE id=? AND estabelecimento_id=?",
    [data.name, data.phone, req.identity!.clientId, storeId()],
  );
  res.json({ ok: true });
});
