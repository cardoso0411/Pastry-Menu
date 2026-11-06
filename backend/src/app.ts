import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import { auth, identify } from "./auth.js";
import { admin, uploadDir } from "./admin.js";
import { orders, adminOrders } from "./orders.js";
import { pool, rows, storeId, selectStore, currentStore } from "./db.js";
import { catalog } from "./catalog.js";
import { AppError } from "./domain.js";
import { global } from "./global.js";
import { market, storeExtras } from "./market.js";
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
app.use("/api/global", global);
app.use("/api", market);
app.get("/api/default-store", async (_req, res) => {
  const id = process.env.ESTABELECIMENTO_ID;
  const [store] = id ? await rows(pool, "SELECT identificador_url slug FROM estabelecimentos WHERE id=? AND ativo=1", [id]) : [];
  res.json({ slug: store?.slug || null });
});
const storeRouter = express.Router();
storeRouter.use(identify);
storeRouter.use("/auth", auth);
storeRouter.get("/menu", async (_req, res) => {
  const [store] = await rows(
    pool,
    "SELECT id,nome,identificador_url slug,telefone,ativo,descricao,url_imagem,tempo_min,tempo_max,taxa_entrega,pedido_minimo,frete_gratis_acima FROM estabelecimentos WHERE id=?",
    [storeId()],
  );
  if (!store?.ativo)
    throw new AppError(503, "Estabelecimento não configurado ou indisponível.");
  const [popular, rating] = await Promise.all([
    rows(pool, "SELECT i.produto_id id FROM itens_pedido i JOIN pedidos p ON p.id=i.pedido_id AND p.estabelecimento_id=i.estabelecimento_id WHERE i.estabelecimento_id=? AND p.situacao='finalizado' AND i.produto_id IS NOT NULL GROUP BY i.produto_id ORDER BY SUM(i.quantidade) DESC,i.produto_id LIMIT 4", [storeId()]),
    rows(pool, "SELECT COUNT(*) avaliacoes,ROUND(AVG(nota),1) nota FROM avaliacoes WHERE estabelecimento_id=?", [storeId()]),
  ]);
  res.json({
    store: { ...store, avaliacoes: Number(rating[0]?.avaliacoes || 0), nota: rating[0]?.nota || null },
    products: await catalog(pool),
    popularProductIds: popular.map(p => String(p.id)),
    categories: await rows(
      pool,
      "SELECT * FROM categorias WHERE estabelecimento_id=? AND ativo=1 ORDER BY ordem_exibicao,id",
      [storeId()],
    ),
  });
});
storeRouter.use("/orders", orders);
storeRouter.use("/admin/orders", adminOrders);
storeRouter.use(storeExtras);
storeRouter.use("/admin", admin);
app.use("/api/stores/:slug", selectStore, (req, _res, next) => currentStore() ? next() : next(new AppError(404, "Loja não encontrada.")), storeRouter);
app.use("/api", storeRouter);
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
