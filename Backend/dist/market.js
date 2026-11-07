import { Router } from "express";
import { z } from "zod";
import { pool, rows, run, storeId } from "./db.js";
import { AppError, id } from "./domain.js";
import { requireClient, requireManager } from "./auth.js";
export const market = Router();
export const storeExtras = Router();
const activeCampaigns = `SELECT c.id,c.estabelecimento_id,c.titulo,c.descricao,c.url_imagem,c.tipo,c.valor,c.pedido_minimo,c.inicio,c.fim FROM campanhas c JOIN estabelecimentos e ON e.id=c.estabelecimento_id WHERE e.ativo=1 AND c.ativo=1 AND c.inicio<=UTC_TIMESTAMP() AND c.fim>UTC_TIMESTAMP()`;
export async function storeDirectory() {
    const stores = await rows(pool, `SELECT e.id,e.nome,e.identificador_url slug,e.telefone,e.descricao,e.url_imagem,e.tempo_min,e.tempo_max,e.taxa_entrega,e.pedido_minimo,e.frete_gratis_acima,e.recomendada,COUNT(DISTINCT a.id) avaliacoes,ROUND(AVG(a.nota),1) nota,ROUND(100*AVG(a.nota>=4)) recomendacao FROM estabelecimentos e LEFT JOIN avaliacoes a ON a.estabelecimento_id=e.id WHERE e.ativo=1 GROUP BY e.id ORDER BY e.recomendada DESC,e.nome`);
    const categories = await rows(pool, "SELECT c.estabelecimento_id,c.nome FROM categorias c JOIN produtos p ON p.categoria_id=c.id AND p.estabelecimento_id=c.estabelecimento_id JOIN estabelecimentos e ON e.id=c.estabelecimento_id WHERE c.ativo=1 AND p.disponivel=1 AND e.ativo=1 GROUP BY c.estabelecimento_id,c.nome");
    const campaigns = await rows(pool, `${activeCampaigns} ORDER BY c.id DESC`);
    return { stores: stores.map(s => ({ ...s, categories: categories.filter(c => c.estabelecimento_id === s.id).map(c => c.nome), campaigns: campaigns.filter(c => c.estabelecimento_id === s.id) })), categories: [...new Set(categories.map(c => c.nome))].sort((a, b) => a.localeCompare(b, "pt-BR")), campaigns };
}
market.get("/stores", async (_req, res) => res.json(await storeDirectory()));
storeExtras.get("/reviews", async (_req, res) => res.json(await rows(pool, "SELECT a.nota,a.comentario,a.criado_em,c.nome FROM avaliacoes a JOIN contas c ON c.id=a.conta_id WHERE a.estabelecimento_id=? ORDER BY a.id DESC LIMIT 50", [storeId()])));
storeExtras.post("/reviews", requireClient, async (req, res) => {
    if (!req.identity?.accountId)
        throw new AppError(401, "Entre com a conta da plataforma para avaliar.");
    const d = z.object({ orderId: id, rating: z.number().int().min(1).max(5), comment: z.string().max(1000).default("") }).parse(req.body);
    const [order] = await rows(pool, "SELECT p.id FROM pedidos p JOIN clientes c ON c.id=p.cliente_id AND c.estabelecimento_id=p.estabelecimento_id JOIN contas a ON a.google_sub=c.google_sub WHERE p.id=? AND p.estabelecimento_id=? AND p.situacao='finalizado' AND a.id=?", [d.orderId, storeId(), req.identity.accountId]);
    if (!order)
        throw new AppError(403, "Somente pedidos concluídos da sua conta podem ser avaliados.");
    try {
        await run(pool, "INSERT INTO avaliacoes (estabelecimento_id,pedido_id,conta_id,nota,comentario) VALUES (?,?,?,?,?)", [storeId(), d.orderId, req.identity.accountId, d.rating, d.comment]);
    }
    catch (e) {
        if (e.code === "ER_DUP_ENTRY")
            throw new AppError(409, "Este pedido já foi avaliado.");
        throw e;
    }
    res.status(201).json({ ok: true });
});
storeExtras.get("/campaigns", async (_req, res) => res.json(await rows(pool, `${activeCampaigns} AND c.estabelecimento_id=? ORDER BY c.id DESC`, [storeId()])));
storeExtras.get("/admin/campaigns", requireManager, async (_req, res) => res.json(await rows(pool, "SELECT * FROM campanhas WHERE estabelecimento_id=? ORDER BY id DESC", [storeId()])));
const campaignSchema = z.object({ title: z.string().trim().min(2).max(160), description: z.string().max(500).nullable(), image: z.string().max(2048).nullable(), type: z.enum(["percentual", "valor", "frete_gratis"]), value: z.number().nonnegative(), minimum: z.number().nonnegative(), start: z.string().datetime(), end: z.string().datetime(), active: z.boolean() }).refine(d => d.end > d.start && (d.type !== "percentual" || d.value <= 100));
const mysqlDate = (s) => new Date(s).toISOString().slice(0, 19).replace("T", " ");
storeExtras.post("/admin/campaigns", requireManager, async (req, res) => {
    const d = campaignSchema.parse(req.body);
    const result = await run(pool, "INSERT INTO campanhas (estabelecimento_id,titulo,descricao,url_imagem,tipo,valor,pedido_minimo,inicio,fim,ativo) VALUES (?,?,?,?,?,?,?,?,?,?)", [storeId(), d.title, d.description, d.image, d.type, d.value, d.minimum, mysqlDate(d.start), mysqlDate(d.end), d.active]);
    res.status(201).json({ id: String(result.insertId) });
});
storeExtras.put("/admin/campaigns/:id", requireManager, async (req, res) => {
    const d = campaignSchema.parse(req.body);
    const r = await run(pool, "UPDATE campanhas SET titulo=?,descricao=?,url_imagem=?,tipo=?,valor=?,pedido_minimo=?,inicio=?,fim=?,ativo=? WHERE id=? AND estabelecimento_id=?", [d.title, d.description, d.image, d.type, d.value, d.minimum, mysqlDate(d.start), mysqlDate(d.end), d.active, req.params.id, storeId()]);
    if (!r.affectedRows)
        throw new AppError(404, "Campanha não encontrada.");
    res.json({ ok: true });
});
