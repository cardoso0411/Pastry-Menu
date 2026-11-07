import { Router } from "express";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { pool, rows, run, transaction, storeId } from "./db.js";
import { catalog } from "./catalog.js";
import { orderSchema, priceLine, decimal, cents, AppError, checkTransition, } from "./domain.js";
import { hash, requireClient, requireStaff } from "./auth.js";
export async function detail(db, orderId) {
    const [order] = await rows(db, "SELECT * FROM pedidos WHERE id=? AND estabelecimento_id=?", [orderId, storeId()]);
    if (!order)
        throw new AppError(404, "Pedido não encontrado.");
    const items = await rows(db, "SELECT * FROM itens_pedido WHERE pedido_id=? AND estabelecimento_id=?", [orderId, storeId()]);
    const extras = await rows(db, "SELECT a.* FROM adicionais_item_pedido a JOIN itens_pedido i ON i.id=a.item_pedido_id WHERE i.pedido_id=? AND a.estabelecimento_id=?", [orderId, storeId()]);
    return {
        ...order,
        items: items.map((i) => ({
            ...i,
            extras: extras.filter((e) => e.item_pedido_id === i.id),
        })),
        history: await rows(db, "SELECT * FROM historico_situacoes_pedido WHERE pedido_id=? AND estabelecimento_id=? ORDER BY id", [orderId, storeId()]),
        payments: await rows(db, "SELECT * FROM pagamentos WHERE pedido_id=? AND estabelecimento_id=?", [orderId, storeId()]),
    };
}
export async function createOrder(clientId, input) {
    const data = orderSchema.parse(input), sid = storeId(), requestHash = hash(JSON.stringify(data));
    return transaction(async (db) => {
        const [store] = await rows(db, "SELECT id,taxa_entrega,pedido_minimo,frete_gratis_acima FROM estabelecimentos WHERE id=? AND ativo=1 FOR UPDATE", [sid]);
        if (!store)
            throw new AppError(409, "Estabelecimento indisponível.");
        const [existing] = await rows(db, "SELECT id,cliente_id,requisicao_hash FROM pedidos WHERE estabelecimento_id=? AND chave_idempotencia=?", [sid, data.key]);
        if (existing) {
            if (existing.cliente_id !== clientId ||
                existing.requisicao_hash !== requestHash)
                throw new AppError(409, "Chave já utilizada para outro pedido.");
            return detail(db, existing.id);
        }
        // All catalog mutations acquire this same store lock, keeping checkout validation atomic.
        const products = await catalog(db);
        const priced = data.lines.map((l) => priceLine(products.find((p) => p.id === l.productId), l));
        const itemTotal = priced.reduce((sum, p) => sum + p.total, 0);
        if (data.modality === "entrega" && !data.address?.trim())
            throw new AppError(400, "Informe o endereço de entrega.");
        if (data.modality === "entrega" && itemTotal < cents(store.pedido_minimo))
            throw new AppError(409, "Pedido abaixo do mínimo para entrega.");
        let fee = data.modality === "entrega" ? cents(store.taxa_entrega) : 0;
        if (data.modality === "entrega" && store.frete_gratis_acima !== null && itemTotal >= cents(store.frete_gratis_acima))
            fee = 0;
        let discount = 0;
        if (data.campaignId) {
            const [campaign] = await rows(db, "SELECT * FROM campanhas WHERE id=? AND estabelecimento_id=? AND ativo=1 AND inicio<=UTC_TIMESTAMP() AND fim>UTC_TIMESTAMP()", [data.campaignId, sid]);
            if (!campaign || itemTotal < cents(campaign.pedido_minimo))
                throw new AppError(409, "Campanha indisponível para este pedido.");
            if (campaign.tipo === "frete_gratis") {
                if (data.modality !== "entrega")
                    throw new AppError(409, "A campanha exige entrega.");
                fee = 0;
            }
            else if (campaign.tipo === "percentual")
                discount = Math.min(itemTotal, Math.round(itemTotal * Number(campaign.valor) / 100));
            else
                discount = Math.min(itemTotal, cents(campaign.valor));
        }
        const total = itemTotal + fee - discount;
        if (total > 9999999999)
            throw new AppError(400, "Valor do pedido acima do limite.");
        if (total !== data.expectedTotal)
            throw new AppError(409, "O preço mudou. Revise e confirme o novo total.", { code: "PRICE_CHANGED", total });
        const [seq] = await rows(db, "SELECT COALESCE(MAX(numero_pedido),0)+1 n FROM pedidos WHERE estabelecimento_id=?", [sid]);
        const result = await run(db, "INSERT INTO pedidos (estabelecimento_id,numero_pedido,cliente_id,celular_cliente,preferencia_pagamento,metodo_solicitado,modalidade,endereco_entrega,taxa_entrega,campanha_id,observacoes,subtotal,valor_desconto,valor_total,chave_idempotencia,requisicao_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", [
            sid,
            seq.n,
            clientId,
            data.phone,
            data.preference,
            data.paymentMethod || null,
            data.modality,
            data.modality === "entrega" ? data.address : null,
            decimal(fee),
            data.campaignId || null,
            data.notes,
            decimal(itemTotal + fee),
            decimal(discount),
            decimal(total),
            data.key,
            requestHash,
        ]);
        const oid = String(result.insertId);
        for (const p of priced) {
            const item = await run(db, "INSERT INTO itens_pedido (estabelecimento_id,pedido_id,produto_id,variante_produto_id,nome_produto_registrado,nome_variante_registrada,preco_unitario,quantidade,observacoes,valor_total_item) VALUES (?,?,?,?,?,?,?,?,?,?)", [
                sid,
                oid,
                p.product.id,
                p.variant?.id || null,
                p.product.nome,
                p.variant?.nome || null,
                decimal(p.unit),
                p.line.quantity,
                p.line.notes,
                decimal(p.total),
            ]);
            for (const extra of p.extras)
                await run(db, "INSERT INTO adicionais_item_pedido (estabelecimento_id,item_pedido_id,adicional_id,nome_adicional_registrado,acrescimo_registrado) VALUES (?,?,?,?,?)", [
                    sid,
                    String(item.insertId),
                    extra.id,
                    extra.nome,
                    extra.acrescimo_preco,
                ]);
        }
        await run(db, "INSERT INTO historico_situacoes_pedido (estabelecimento_id,pedido_id,situacao_nova) VALUES (?,?,'recebido')", [sid, oid]);
        if (clientId)
            await run(db, "UPDATE clientes SET celular=? WHERE id=? AND estabelecimento_id=?", [data.phone, clientId, sid]);
        return detail(db, oid);
    });
}
export const orders = Router();
const guestLimit = rateLimit({
    windowMs: 60000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Muitas consultas. Aguarde um minuto." },
});
const guestPhone = (value) => z.string().regex(/^\d{11}$/, "Informe celular com DDD (11 dígitos).").parse(value);
const guestView = (order) => ({
    id: order.id,
    numero_pedido: order.numero_pedido,
    situacao: order.situacao,
    criado_em: order.criado_em,
    valor_total: order.valor_total,
    celular_cliente: order.celular_cliente,
    preferencia_pagamento: order.preferencia_pagamento,
    metodo_solicitado: order.metodo_solicitado,
    modalidade: order.modalidade,
    endereco_entrega: order.endereco_entrega,
    taxa_entrega: order.taxa_entrega,
    observacoes: order.observacoes,
    ...(order.items && {
        items: order.items.map((item) => ({
            id: item.id,
            nome_produto_registrado: item.nome_produto_registrado,
            nome_variante_registrada: item.nome_variante_registrada,
            quantidade: item.quantidade,
            valor_total_item: item.valor_total_item,
            observacoes: item.observacoes,
            extras: item.extras.map((extra) => ({
                id: extra.id,
                nome_adicional_registrado: extra.nome_adicional_registrado,
            })),
        })),
        history: order.history.map((event) => ({
            id: event.id,
            situacao_nova: event.situacao_nova,
            criado_em: event.criado_em,
        })),
        payments: order.payments.map((payment) => ({
            id: payment.id,
            situacao: payment.situacao,
            metodo: payment.metodo,
            valor: payment.valor,
        })),
    }),
});
orders.post("/guest", guestLimit, async (req, res) => res.status(201).json(guestView(await createOrder(null, req.body))));
orders.get("/guest", guestLimit, async (req, res) => {
    const phone = guestPhone(req.query.phone);
    res.json((await rows(pool, "SELECT id,numero_pedido,situacao,criado_em,valor_total,celular_cliente,preferencia_pagamento,observacoes FROM pedidos WHERE estabelecimento_id=? AND cliente_id IS NULL AND celular_cliente=? ORDER BY id DESC LIMIT 200", [storeId(), phone])).map(guestView));
});
orders.get("/guest/:id", guestLimit, async (req, res) => {
    const phone = guestPhone(req.query.phone);
    const [order] = await rows(pool, "SELECT id FROM pedidos WHERE id=? AND estabelecimento_id=? AND cliente_id IS NULL AND celular_cliente=?", [req.params.id, storeId(), phone]);
    if (!order)
        throw new AppError(404, "Pedido não encontrado.");
    res.json(guestView(await detail(pool, order.id)));
});
orders.get("/", requireClient, async (req, res) => res.json(await rows(pool, "SELECT * FROM pedidos WHERE estabelecimento_id=? AND cliente_id=? ORDER BY id DESC LIMIT 200", [storeId(), req.identity.clientId])));
orders.post("/", requireClient, async (req, res) => res.status(201).json(await createOrder(req.identity.clientId, req.body)));
orders.get("/:id", requireClient, async (req, res) => {
    const [own] = await rows(pool, "SELECT id FROM pedidos WHERE id=? AND estabelecimento_id=? AND cliente_id=?", [req.params.id, storeId(), req.identity.clientId]);
    if (!own)
        throw new AppError(404, "Pedido não encontrado.");
    res.json(await detail(pool, own.id));
});
export const adminOrders = Router();
adminOrders.use(requireStaff);
adminOrders.get("/", async (_req, res) => res.json(await rows(pool, "SELECT * FROM pedidos WHERE estabelecimento_id=? ORDER BY id DESC LIMIT 200", [storeId()])));
adminOrders.get("/:id", async (req, res) => res.json(await detail(pool, String(req.params.id))));
adminOrders.patch("/:id/status", async (req, res) => {
    const { status } = z
        .object({
        status: z.enum([
            "em_preparo",
            "pronto",
            "cliente_avisado",
            "em_entrega",
            "entregue",
            "finalizado",
            "cancelado",
        ]),
    })
        .parse(req.body);
    await transaction(async (db) => {
        const [order] = await rows(db, "SELECT * FROM pedidos WHERE id=? AND estabelecimento_id=? FOR UPDATE", [req.params.id, storeId()]);
        if (!order)
            throw new AppError(404, "Pedido não encontrado.");
        if (order.modalidade === "entrega" && status === "finalizado" && order.situacao !== "entregue")
            throw new AppError(409, "Confirme a entrega antes de finalizar.");
        if (order.modalidade !== "entrega" && ["em_entrega", "entregue"].includes(status))
            throw new AppError(409, "Este pedido é para retirada.");
        const payments = await rows(db, "SELECT valor FROM pagamentos WHERE pedido_id=? AND estabelecimento_id=? AND situacao='pago'", [order.id, storeId()]);
        checkTransition(order.situacao, status, cents(order.valor_total), payments.reduce((s, p) => s + cents(p.valor), 0));
        await run(db, "UPDATE pedidos SET situacao=? WHERE id=? AND estabelecimento_id=?", [status, order.id, storeId()]);
        await run(db, "INSERT INTO historico_situacoes_pedido (estabelecimento_id,pedido_id,alterado_por_usuario_id,situacao_anterior,situacao_nova) VALUES (?,?,?,?,?)", [storeId(), order.id, req.identity.staffId, order.situacao, status]);
    });
    res.json({ ok: true });
});
adminOrders.post("/:id/payment", async (req, res) => {
    const data = z
        .object({
        method: z.enum(["dinheiro", "pix", "credito", "debito"]),
        refund: z.boolean().default(false),
    })
        .parse(req.body);
    await transaction(async (db) => {
        const [order] = await rows(db, "SELECT * FROM pedidos WHERE id=? AND estabelecimento_id=? FOR UPDATE", [req.params.id, storeId()]);
        if (!order)
            throw new AppError(404, "Pedido não encontrado.");
        if (["cancelado", "finalizado"].includes(order.situacao))
            throw new AppError(409, "Pedido encerrado.");
        const paid = await rows(db, "SELECT id FROM pagamentos WHERE pedido_id=? AND estabelecimento_id=? AND situacao='pago'", [order.id, storeId()]);
        if (data.refund) {
            if (!paid.length)
                throw new AppError(409, "Não há pagamento para estornar.");
            await run(db, "UPDATE pagamentos SET situacao='estornado' WHERE pedido_id=? AND estabelecimento_id=? AND situacao='pago'", [order.id, storeId()]);
        }
        else {
            if (paid.length || cents(order.valor_total) === 0)
                throw new AppError(409, "Pagamento já registrado ou pedido gratuito.");
            await run(db, "INSERT INTO pagamentos (estabelecimento_id,pedido_id,metodo,situacao,valor,pago_em) VALUES (?,?,?,'pago',?,UTC_TIMESTAMP())", [storeId(), order.id, data.method, order.valor_total]);
        }
        await run(db, "INSERT INTO historico_situacoes_pedido (estabelecimento_id,pedido_id,alterado_por_usuario_id,situacao_anterior,situacao_nova,observacao) VALUES (?,?,?,?,?,?)", [
            storeId(),
            order.id,
            req.identity.staffId,
            order.situacao,
            order.situacao,
            data.refund
                ? "Estorno presencial confirmado pela equipe."
                : `Pagamento presencial confirmado: ${data.method}.`,
        ]);
    });
    res.json({ ok: true });
});
