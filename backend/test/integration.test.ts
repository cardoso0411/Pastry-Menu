import "../src/env.js";
import test from "node:test";
import assert from "node:assert/strict";
import mysql from "mysql2/promise";
import { readFile } from "node:fs/promises";
import { randomUUID, createHash } from "node:crypto";

// Opt-in: creates and drops only a uniquely named disposable database, never DB_NAME.
test(
  "MySQL: migrações, checkout concorrente, isolamento, pagamentos e rollback",
  { skip: process.env.RUN_DB_TESTS !== "1" },
  async () => {
    const name = `pastry_menu_test_${randomUUID().replaceAll("-", "")}`;
    const root = await mysql.createConnection({
      host: process.env.DB_HOST || "localhost",
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD,
      multipleStatements: true,
    });
    let server: import("node:http").Server | undefined;
    let db: typeof import("../src/db.js") | undefined;
    try {
      await root.query(
        `CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      );
      await root.changeUser({ database: name });
      await root.query(
        await readFile(
          new URL("../../database/schema.sql", import.meta.url),
          "utf8",
        ),
      );
      process.env.DB_NAME = name;
      process.env.ESTABELECIMENTO_ID = "1";
      process.env.APP_ORIGIN = "http://localhost:5173";
      db = await import("../src/db.js");
      const { migrate } = await import("../src/migrate.js");
      await root.query(
        "INSERT INTO estabelecimentos (id,nome,identificador_url) VALUES (1,'Estrela Teste','estrela-teste'),(2,'Outro Teste','outro-teste')",
      );
      await root.query(
        "INSERT INTO usuarios (id,estabelecimento_id,nome,email,hash_senha,funcao) VALUES (1,1,'Admin','admin@example.test','legacy','proprietario')",
      );
      await migrate();
      await migrate();
      assert.equal(
        (
          await db.rows(db.pool, "SELECT hash_senha FROM usuarios WHERE id=1")
        )[0].hash_senha,
        "legacy",
      );
      await root.query(
        "INSERT INTO clientes (id,estabelecimento_id,google_sub,nome,email) VALUES (1,1,'test-google-1','Um','um@example.test'),(2,1,'test-google-2','Dois','dois@example.test')",
      );
      await root.query(
        "INSERT INTO produtos (id,estabelecimento_id,nome,preco_base) VALUES (1,1,'Pastel','10.00'),(2,2,'Outro','20.00')",
      );
      await root.query(
        "INSERT INTO variantes_produto (id,estabelecimento_id,produto_id,nome,preco_variante) VALUES (1,1,1,'Grande','12.00')",
      );
      await root.query(
        "INSERT INTO grupos_adicionais (id,estabelecimento_id,nome,minimo_selecoes,maximo_selecoes) VALUES (1,1,'Extras',1,1)",
      );
      await root.query(
        "INSERT INTO adicionais (id,estabelecimento_id,grupo_adicional_id,nome,acrescimo_preco) VALUES (1,1,1,'Queijo','2.50')",
      );
      await root.query(
        "INSERT INTO produtos_grupos_adicionais (estabelecimento_id,produto_id,grupo_adicional_id) VALUES (1,1,1)",
      );
      const { createOrder } = await import("../src/orders.js");
      const payload = () => ({
        lines: [
          {
            productId: "1",
            variantId: "1",
            extras: ["1"],
            quantity: 2,
            notes: "Sem cebola",
          },
        ],
        phone: "11999999999",
        preference: "caixa",
        notes: "Teste",
        expectedTotal: 2900,
        key: randomUUID(),
      });
      const first = payload();
      const duplicates = await Promise.all([
        createOrder("1", first),
        createOrder("1", first),
      ]);
      assert.equal(duplicates[0].id, duplicates[1].id);
      assert.equal(duplicates[0].valor_total, "29.00");
      assert.equal(duplicates[0].items[0].extras.length, 1);
      await assert.rejects(() => createOrder("2", first));
      const parallel = await Promise.all(
        Array.from({ length: 5 }, () => createOrder("1", payload())),
      );
      assert.equal(new Set(parallel.map((p) => p.numero_pedido)).size, 5);
      await assert.rejects(() =>
        createOrder("1", { ...payload(), expectedTotal: 1 }),
      );
      await assert.rejects(() =>
        createOrder("1", {
          ...payload(),
          lines: [{ ...first.lines[0], productId: "2" }],
        }),
      );
      const before = (
        await db.rows(db.pool, "SELECT COUNT(*) n FROM pedidos")
      )[0].n;
      await assert.rejects(() =>
        db!.transaction(async (conn) => {
          await db!.run(
            conn,
            "INSERT INTO pedidos (estabelecimento_id,numero_pedido,celular_cliente) VALUES (1,9999,'11999999999')",
          );
          throw new Error("force rollback");
        }),
      );
      assert.equal(
        (await db.rows(db.pool, "SELECT COUNT(*) n FROM pedidos"))[0].n,
        before,
      );
      await root.query(
        "UPDATE produtos SET nome='Alterado',preco_base='99.00' WHERE id=1",
      );
      const { detail } = await import("../src/orders.js");
      assert.equal(
        (await detail(db.pool, duplicates[0].id)).items[0]
          .nome_produto_registrado,
        "Pastel",
      );
      const tokens = {
        client: "client-session",
        other: "other-session",
        staff: "staff-session",
      };
      for (const [kind, token] of Object.entries(tokens))
        await db.run(
          db.pool,
          "INSERT INTO sessoes (token_hash,cliente_id,usuario_id,estabelecimento_id,expira_em) VALUES (?,?,?,1,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY))",
          [
            createHash("sha256").update(token).digest("hex"),
            kind === "other" ? "2" : "1",
            kind === "staff" ? "1" : null,
          ],
        );
      const { app } = await import("../src/app.js");
      server = app.listen(0, "127.0.0.1");
      await new Promise<void>((resolve) => server!.on("listening", resolve));
      const address = server.address() as import("node:net").AddressInfo;
      async function call(
        path: string,
        token: string,
        method = "GET",
        body?: unknown,
      ) {
        return fetch(`http://127.0.0.1:${address.port}/api${path}`, {
          method,
          headers: {
            cookie: `session=${token}`,
            origin: "http://localhost:5173",
            "content-type": "application/json",
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      }
      const oid = duplicates[0].id;
      const guestPayload = payload();
      const guestCreated = await call("/orders/guest", "", "POST", guestPayload);
      assert.equal(guestCreated.status, 201);
      const guestOrder = await guestCreated.json() as { id: string };
      const directory = await call("/stores", "");
      assert.equal(directory.status, 200);
      assert.equal((await directory.json() as { stores: unknown[] }).stores.length, 2);
      assert.equal((await call("/default-store", "").then(r => r.json()) as { slug: string }).slug, "estrela-teste");
      const otherMenu = await call("/stores/outro-teste/menu", "");
      const otherCatalog = await otherMenu.json() as { store: { nome: string }; popularProductIds: string[] };
      assert.equal(otherCatalog.store.nome, "Outro Teste");
      assert.deepEqual(otherCatalog.popularProductIds, []);
      const otherPayload = { ...payload(), lines: [{ productId: "2", variantId: null, extras: [], quantity: 1, notes: "" }], expectedTotal: 2000 };
      assert.equal((await call("/stores/outro-teste/orders/guest", "", "POST", otherPayload)).status, 201);
      assert.equal((await call("/stores/outro-teste/orders/guest", "", "POST", { ...otherPayload, key: randomUUID(), lines: [{ ...otherPayload.lines[0], productId: "1" }] })).status, 409);
      await root.query("UPDATE estabelecimentos SET taxa_entrega=4.99,pedido_minimo=20 WHERE id=1");
      await root.query("INSERT INTO campanhas (estabelecimento_id,titulo,tipo,valor,inicio,fim) VALUES (1,'Desconto teste','percentual',10,DATE_SUB(UTC_TIMESTAMP(),INTERVAL 1 DAY),DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY))");
      const [campaigns] = await root.query("SELECT id FROM campanhas WHERE estabelecimento_id=1");
      const campaignId = String((campaigns as { id: number }[])[0].id);
      const delivery = await call("/stores/estrela-teste/orders/guest", "", "POST", { ...payload(), key: randomUUID(), modality: "entrega", address: "Rua Teste, 10", campaignId, expectedTotal: 3109 });
      assert.equal(delivery.status, 201, JSON.stringify(await delivery.clone().json()));
      const deliveredOrder = await delivery.json() as { id: string; modalidade: string; valor_total: string };
      assert.equal(deliveredOrder.valor_total, "31.09");
      assert.equal((await call("/stores/outro-teste/orders/guest", "", "POST", { ...otherPayload, key: randomUUID(), campaignId })).status, 409);
      assert.equal((await call("/stores/estrela-teste/orders/guest", "", "POST", { ...payload(), key: randomUUID(), modality: "entrega", address: "", expectedTotal: 10399 })).status, 400);
      const campaignCreated = await call("/stores/estrela-teste/admin/campaigns", tokens.staff, "POST", { title: "Entrega grátis", description: null, image: null, type: "frete_gratis", value: 0, minimum: 20, start: new Date(Date.now() - 3600000).toISOString(), end: new Date(Date.now() + 86400000).toISOString(), active: true });
      assert.equal(campaignCreated.status, 201);
      assert.equal((await call("/stores/outro-teste/admin/campaigns", tokens.staff)).status, 403);
      const guestRepeat = await call("/orders/guest", "", "POST", guestPayload);
      assert.equal((await guestRepeat.json() as { id: string }).id, guestOrder.id);
      assert.equal((await call("/orders/guest", "", "POST", { ...payload(), phone: "123" })).status, 400);
      assert.equal((await call("/orders/guest", "", "POST", { ...payload(), expectedTotal: 1 })).status, 409);
      const guestList = await call("/orders/guest?phone=11999999999", "");
      assert.equal(guestList.status, 200);
      assert.deepEqual((await guestList.json() as { id: string }[]).map((order) => order.id), [deliveredOrder.id, guestOrder.id]);
      assert.equal((await call(`/orders/guest/${oid}?phone=11999999999`, "")).status, 404);
      assert.equal((await call(`/orders/guest/${guestOrder.id}?phone=11888888888`, "")).status, 404);
      assert.equal((await call("/orders/guest?phone=123", "")).status, 400);
      assert.equal((await call(`/admin/orders/${guestOrder.id}/status`, tokens.staff, "PATCH", { status: "em_preparo" })).status, 200);
      const guestDetail = await call(`/orders/guest/${guestOrder.id}?phone=11999999999`, "");
      assert.equal((await guestDetail.json() as { situacao: string }).situacao, "em_preparo");
      assert.equal((await call(`/orders/${oid}`, tokens.other)).status, 404);
      assert.equal((await call("/admin/orders", tokens.client)).status, 403);
      assert.equal((await call("/stores/outro-teste/admin/orders", tokens.staff)).status, 403);
      assert.equal((await call("/orders", "")).status, 401);
      assert.equal((await call("/admin/orders", tokens.staff)).status, 200);
      assert.equal(
        (
          await call(`/admin/orders/${oid}/status`, tokens.staff, "PATCH", {
            status: "em_preparo",
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await call(`/admin/orders/${oid}/status`, tokens.staff, "PATCH", {
            status: "pronto",
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await call(`/admin/orders/${oid}/status`, tokens.staff, "PATCH", {
            status: "finalizado",
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await call(`/admin/orders/${oid}/payment`, tokens.staff, "POST", {
            method: "dinheiro",
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await call(`/admin/orders/${oid}/payment`, tokens.staff, "POST", {
            method: "dinheiro",
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await call(`/admin/orders/${oid}/status`, tokens.staff, "PATCH", {
            status: "cancelado",
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await call(`/admin/orders/${oid}/status`, tokens.staff, "PATCH", {
            status: "finalizado",
          })
        ).status,
        200,
      );
      const rankedMenu = await call("/stores/estrela-teste/menu", "").then(r => r.json()) as { popularProductIds: string[] };
      assert.deepEqual(rankedMenu.popularProductIds, ["1"]);
      const isolatedMenu = await call("/stores/outro-teste/menu", "").then(r => r.json()) as { popularProductIds: string[] };
      assert.deepEqual(isolatedMenu.popularProductIds, []);
      process.env.PLATFORM_ADMIN_EMAIL = "um@example.test";
      await root.query("INSERT INTO contas (google_sub,nome,email) VALUES ('test-google-1','Um','um@example.test')");
      const globalToken = "global-test-session";
      await db.run(db.pool, "INSERT INTO sessoes_globais (token_hash,conta_id,expira_em) VALUES (?,1,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY))", [createHash("sha256").update(globalToken).digest("hex")]);
      async function globalCall(path: string, method = "GET", body?: unknown) {
        return fetch(`http://127.0.0.1:${address.port}/api${path}`, { method, headers: { cookie: `global_session=${globalToken}`, origin: "http://localhost:5173", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
      }
      assert.equal((await globalCall("/global/favorites/estrela-teste", "POST")).status, 200);
      assert.equal((await globalCall("/global/favorites").then(r => r.json()) as { slug: string }[])[0].slug, "estrela-teste");
      const review = await globalCall("/stores/estrela-teste/reviews", "POST", { orderId: oid, rating: 5, comment: "Ótimo" });
      assert.equal(review.status, 201, JSON.stringify(await review.clone().json()));
      assert.equal((await globalCall("/stores/estrela-teste/reviews", "POST", { orderId: oid, rating: 5, comment: "Duplicada" })).status, 409);
      assert.equal((await globalCall("/stores/outro-teste/reviews", "POST", { orderId: oid, rating: 5 })).status, 403);
      const createdStore = await globalCall("/global/platform/stores", "POST", { name: "Nova Loja", slug: "nova-loja", ownerEmail: "dono@example.test" });
      assert.equal(createdStore.status, 201);
      assert.equal((await call("/global/platform/stores", "")).status, 403);
      assert.equal((await globalCall("/stores/nova-loja/menu")).status, 200);
      const [owner] = await root.query("SELECT email FROM usuarios WHERE estabelecimento_id=(SELECT id FROM estabelecimentos WHERE identificador_url='nova-loja')");
      assert.equal((owner as { email: string }[])[0].email, "dono@example.test");
      assert.equal((await call(`/stores/estrela-teste/admin/orders/${deliveredOrder.id}/status`, tokens.staff, "PATCH", { status: "em_preparo" })).status, 200);
      assert.equal((await call(`/stores/estrela-teste/admin/orders/${deliveredOrder.id}/status`, tokens.staff, "PATCH", { status: "pronto" })).status, 200);
      assert.equal((await call(`/stores/estrela-teste/admin/orders/${deliveredOrder.id}/status`, tokens.staff, "PATCH", { status: "finalizado" })).status, 409);
      assert.equal((await call(`/stores/estrela-teste/admin/orders/${deliveredOrder.id}/status`, tokens.staff, "PATCH", { status: "em_entrega" })).status, 200);
      assert.equal((await call(`/stores/estrela-teste/admin/orders/${deliveredOrder.id}/status`, tokens.staff, "PATCH", { status: "entregue" })).status, 200);
      assert.equal((await call(`/stores/estrela-teste/admin/orders/${deliveredOrder.id}/payment`, tokens.staff, "POST", { method: "pix" })).status, 200);
      assert.equal((await call(`/stores/estrela-teste/admin/orders/${deliveredOrder.id}/status`, tokens.staff, "PATCH", { status: "finalizado" })).status, 200);
      const second = parallel[0].id;
      await call(`/admin/orders/${second}/payment`, tokens.staff, "POST", {
        method: "pix",
      });
      assert.equal(
        (
          await call(`/admin/orders/${second}/payment`, tokens.staff, "POST", {
            method: "pix",
            refund: true,
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await call(`/admin/orders/${second}/status`, tokens.staff, "PATCH", {
            status: "cancelado",
          })
        ).status,
        200,
      );
      await root.query("UPDATE usuarios SET ativo=0 WHERE id=1");
      assert.equal((await call("/admin/orders", tokens.staff)).status, 403);
    } finally {
      if (server)
        await new Promise<void>((resolve) => server!.close(() => resolve()));
      if (db) await db.pool.end();
      // Name generated internally above; never use an environment-provided database here.
      await root.query(`DROP DATABASE IF EXISTS \`${name}\``);
      await root.end();
    }
  },
);
