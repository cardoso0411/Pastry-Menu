import { Router } from "express";
import multer from "multer";
import { fileTypeFromBuffer } from "file-type";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { z } from "zod";
import { pool, rows, run, transaction, storeId } from "./db.js";
import { requireStaff, requireManager } from "./auth.js";
import { AppError, id } from "./domain.js";
export const uploadDir = path.resolve("uploads");
const price = z.string().regex(/^\d{1,8}(\.\d{1,2})?$/);
const active = z.number().int().min(0).max(1);
const position = z.number().int().min(0).max(65535).default(0);
const name = z.string().trim().min(1).max(100);
const specs = {
  categories: {
    table: "categorias",
    schema: z.object({
      nome: name,
      descricao: z.string().max(500).nullable().default(null),
      ativo: active,
      ordem_exibicao: position,
    }),
  },
  products: {
    table: "produtos",
    schema: z.object({
      nome: z.string().trim().min(1).max(160),
      descricao: z.string().max(10000).default(""),
      categoria_id: id.nullable(),
      preco_base: price,
      url_imagem: z
        .string()
        .max(2048)
        .refine(
          (s) =>
            !s ||
            /^\/uploads\/[a-f0-9-]+\.(jpg|png|webp)$/.test(s) ||
            /^https:\/\//.test(s),
          "Use uma imagem enviada ou URL HTTPS.",
        )
        .nullable(),
      disponivel: active,
      ordem_exibicao: position,
    }),
  },
  variants: {
    table: "variantes_produto",
    schema: z.object({
      produto_id: id,
      nome: name,
      preco_variante: price.nullable(),
      ativo: active,
      ordem_exibicao: position,
    }),
  },
  groups: {
    table: "grupos_adicionais",
    schema: z
      .object({
        nome: name,
        minimo_selecoes: z.number().int().min(0).max(255),
        maximo_selecoes: z.number().int().min(0).max(255),
        ativo: active,
      })
      .refine(
        (x) => x.maximo_selecoes >= x.minimo_selecoes,
        "Máximo deve ser maior ou igual ao mínimo.",
      ),
  },
  extras: {
    table: "adicionais",
    schema: z.object({
      grupo_adicional_id: id,
      nome: name,
      acrescimo_preco: price,
      ativo: active,
      ordem_exibicao: position,
    }),
  },
};
export const admin = Router();
admin.use(requireStaff);
admin.get("/metrics", async (_req, res) => {
  const [result] = await rows(
    pool,
    `SELECT COUNT(*) total, COALESCE(SUM(situacao NOT IN ('finalizado','cancelado')),0) abertos, COALESCE(SUM(situacao='finalizado'),0) finalizados FROM pedidos WHERE estabelecimento_id=?`,
    [storeId()],
  );
  const [sales] = await rows(
    pool,
    "SELECT COALESCE(SUM(valor),0) recebido FROM pagamentos WHERE estabelecimento_id=? AND situacao='pago'",
    [storeId()],
  );
  res.json({ ...result, ...sales });
});
admin.get("/customers", requireManager, async (_req, res) =>
  res.json(
    await rows(
      pool,
      "SELECT c.id,c.nome,c.email,c.celular,COUNT(p.id) pedidos FROM clientes c LEFT JOIN pedidos p ON p.cliente_id=c.id AND p.estabelecimento_id=c.estabelecimento_id WHERE c.estabelecimento_id=? GROUP BY c.id ORDER BY c.nome",
      [storeId()],
    ),
  ),
);
admin.get("/store", requireManager, async (_req, res) =>
  res.json(
    (
      await rows(
        pool,
        "SELECT nome,telefone,descricao,url_imagem,tempo_min,tempo_max,taxa_entrega,pedido_minimo,frete_gratis_acima FROM estabelecimentos WHERE id=?",
        [storeId()],
      )
    )[0],
  ),
);
admin.patch("/store", requireManager, async (req, res) => {
  const d = z
    .object({
      nome: z.string().trim().min(1).max(160),
      telefone: z.string().max(30).nullable(),
      descricao: z.string().max(1000).nullable().optional(),
      url_imagem: z.string().max(2048).nullable().optional(),
      tempo_min: z.number().int().nonnegative().max(1440).nullable().optional(),
      tempo_max: z.number().int().nonnegative().max(1440).nullable().optional(),
      taxa_entrega: z.number().nonnegative().optional(),
      pedido_minimo: z.number().nonnegative().optional(),
      frete_gratis_acima: z.number().nonnegative().nullable().optional(),
    })
    .parse(req.body);
  await run(pool, "UPDATE estabelecimentos SET nome=?,telefone=?,descricao=COALESCE(?,descricao),url_imagem=COALESCE(?,url_imagem),tempo_min=COALESCE(?,tempo_min),tempo_max=COALESCE(?,tempo_max),taxa_entrega=COALESCE(?,taxa_entrega),pedido_minimo=COALESCE(?,pedido_minimo),frete_gratis_acima=? WHERE id=?", [
    d.nome,
    d.telefone,
    d.descricao ?? null,
    d.url_imagem ?? null,
    d.tempo_min ?? null,
    d.tempo_max ?? null,
    d.taxa_entrega ?? null,
    d.pedido_minimo ?? null,
    d.frete_gratis_acima ?? null,
    storeId(),
  ]);
  res.json({ ok: true });
});
admin.post(
  "/upload",
  requireManager,
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  }).single("image"),
  async (req, res) => {
    if (!req.file) throw new AppError(400, "Selecione uma imagem.");
    const type = await fileTypeFromBuffer(req.file.buffer);
    if (!type || !["image/jpeg", "image/png", "image/webp"].includes(type.mime))
      throw new AppError(400, "Use JPG, PNG ou WebP de até 5 MB.");
    await mkdir(uploadDir, { recursive: true });
    const filename = `${randomUUID()}.${type.ext}`;
    await writeFile(path.join(uploadDir, filename), req.file.buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  },
);
admin.get("/product-groups", requireManager, async (_req, res) =>
  res.json(
    await rows(
      pool,
      "SELECT * FROM produtos_grupos_adicionais WHERE estabelecimento_id=?",
      [storeId()],
    ),
  ),
);
admin.put("/products/:id/groups", requireManager, async (req, res) => {
  const { groups } = z
    .object({
      groups: z
        .array(id)
        .max(100)
        .refine((a) => new Set(a).size === a.length),
    })
    .parse(req.body);
  await transaction(async (db) => {
    await rows(db, "SELECT id FROM estabelecimentos WHERE id=? FOR UPDATE", [
      storeId(),
    ]);
    if (
      !(
        await rows(
          db,
          "SELECT id FROM produtos WHERE id=? AND estabelecimento_id=?",
          [req.params.id, storeId()],
        )
      ).length
    )
      throw new AppError(404, "Produto não encontrado.");
    for (const g of groups)
      if (
        !(
          await rows(
            db,
            "SELECT id FROM grupos_adicionais WHERE id=? AND estabelecimento_id=?",
            [g, storeId()],
          )
        ).length
      )
        throw new AppError(400, "Grupo inválido.");
    await run(
      db,
      "DELETE FROM produtos_grupos_adicionais WHERE produto_id=? AND estabelecimento_id=?",
      [req.params.id, storeId()],
    );
    for (const [i, g] of groups.entries())
      await run(
        db,
        "INSERT INTO produtos_grupos_adicionais (estabelecimento_id,produto_id,grupo_adicional_id,ordem_exibicao) VALUES (?,?,?,?)",
        [storeId(), req.params.id, g, i],
      );
  });
  res.json({ ok: true });
});
for (const [route, spec] of Object.entries(specs)) {
  admin.get(`/${route}`, requireManager, async (_req, res) =>
    res.json(
      await rows(
        pool,
        `SELECT * FROM ${spec.table} WHERE estabelecimento_id=? ORDER BY id DESC`,
        [storeId()],
      ),
    ),
  );
  for (const method of ["post", "put"] as const)
    admin[method](
      `/${route}${method === "put" ? "/:id" : ""}`,
      requireManager,
      async (req, res) => {
        const d = spec.schema.parse(req.body) as Record<string, unknown>;
        const result = await transaction(async (db) => {
          await rows(
            db,
            "SELECT id FROM estabelecimentos WHERE id=? FOR UPDATE",
            [storeId()],
          );
          for (const [field, table] of [
            ["categoria_id", "categorias"],
            ["produto_id", "produtos"],
            ["grupo_adicional_id", "grupos_adicionais"],
          ])
            if (
              d[field] &&
              !(
                await rows(
                  db,
                  `SELECT id FROM ${table} WHERE id=? AND estabelecimento_id=?`,
                  [d[field], storeId()],
                )
              ).length
            )
              throw new AppError(400, "Relacionamento inválido.");
          const keys = Object.keys(d);
          if (method === "post")
            return run(
              db,
              `INSERT INTO ${spec.table} (estabelecimento_id,${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")},?)`,
              [storeId(), ...Object.values(d)],
            );
          if (
            !(
              await rows(
                db,
                `SELECT id FROM ${spec.table} WHERE id=? AND estabelecimento_id=?`,
                [req.params.id, storeId()],
              )
            ).length
          )
            throw new AppError(404, "Registro não encontrado.");
          await run(
            db,
            `UPDATE ${spec.table} SET ${keys.map((k) => `${k}=?`).join(",")} WHERE id=? AND estabelecimento_id=?`,
            [...Object.values(d), req.params.id, storeId()],
          );
          return { insertId: req.params.id };
        });
        res
          .status(method === "post" ? 201 : 200)
          .json({ id: String(result.insertId) });
      },
    );
  admin.delete(`/${route}/:id`, requireManager, async (req, res) => {
    await transaction(async (db) => {
      await rows(db, "SELECT id FROM estabelecimentos WHERE id=? FOR UPDATE", [
        storeId(),
      ]);
      try {
        const r = await run(
          db,
          `DELETE FROM ${spec.table} WHERE id=? AND estabelecimento_id=?`,
          [req.params.id, storeId()],
        );
        if (!r.affectedRows)
          throw new AppError(404, "Registro não encontrado.");
      } catch (e: any) {
        if (e.code === "ER_ROW_IS_REFERENCED_2")
          throw new AppError(
            409,
            "Registro vinculado a outros dados. Edite e desative para preservar o histórico.",
          );
        throw e;
      }
    });
    res.json({ ok: true });
  });
}
