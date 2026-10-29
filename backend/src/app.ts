import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import { auth, identify } from "./auth.js";
import { admin, uploadDir } from "./admin.js";
import { orders, adminOrders } from "./orders.js";
import { pool, rows, storeId } from "./db.js";
import { catalog } from "./catalog.js";
import { AppError } from "./domain.js";
export const app = express();
app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "same-origin" } }));
app.use(express.json({ limit: "100kb" }), cookieParser());
app.use("/api", (req, _res, next) => {
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    req.get("origin") !== (process.env.APP_ORIGIN || "http://localhost:5173")
  )
    return next(new AppError(403, "Origem da requisição não permitida."));
  next();
});
app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: 180,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Muitas requisições. Aguarde um minuto." },
  }),
);
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use(
  "/uploads",
  express.static(uploadDir, { index: false, dotfiles: "deny" }),
);
app.use("/api", identify);
app.use("/api/auth", auth);
app.get("/api/menu", async (_req, res) => {
  const [store] = await rows(
    pool,
    "SELECT id,nome,telefone,ativo FROM estabelecimentos WHERE id=?",
    [storeId()],
  );
  if (!store?.ativo)
    throw new AppError(503, "Estabelecimento não configurado ou indisponível.");
  res.json({
    store,
    products: await catalog(pool),
    categories: await rows(
      pool,
      "SELECT * FROM categorias WHERE estabelecimento_id=? AND ativo=1 ORDER BY ordem_exibicao,id",
      [storeId()],
    ),
  });
});
app.use("/api/orders", orders);
app.use("/api/admin/orders", adminOrders);
app.use("/api/admin", admin);
app.use("/api", (_req, res) =>
  res.status(404).json({ message: "Rota não encontrada." }),
);
app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (err instanceof ZodError)
      return res
        .status(400)
        .json({
          message: err.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; "),
        });
    if (err instanceof AppError)
      return res
        .status(err.status)
        .json({ message: err.message, details: err.details });
    if (err.code === "ER_DUP_ENTRY")
      return res
        .status(409)
        .json({ message: "Já existe um registro com esses dados." });
    if (err.code === "ER_ROW_IS_REFERENCED_2")
      return res
        .status(409)
        .json({
          message: "O registro possui vínculos que precisam ser preservados.",
        });
    if (err.code === "LIMIT_FILE_SIZE")
      return res
        .status(400)
        .json({ message: "A imagem deve ter no máximo 5 MB." });
    if (err.type === "entity.parse.failed")
      return res.status(400).json({ message: "JSON inválido." });
    console.error("Falha na API:", err.code || err.name);
    return res
      .status(503)
      .json({
        message:
          "Serviço indisponível. Confira a configuração do backend e a conexão com o banco.",
      });
  },
);
