import test from "node:test";
import assert from "node:assert/strict";
import {
  cents,
  decimal,
  priceLine,
  checkTransition,
  orderSchema,
} from "../src/domain.js";
import { requireClient, requireStaff, requireManager } from "../src/auth.js";
const product = {
  disponivel: 1,
  categoryActive: 1,
  preco_base: "10.10",
  variants: [{ id: "2", nome: "Grande", ativo: 1, preco_variante: "15.20" }],
  groups: [
    {
      id: "3",
      nome: "Recheio",
      ativo: 1,
      minimo_selecoes: 1,
      maximo_selecoes: 1,
      extras: [
        { id: "4", nome: "Queijo", ativo: 1, acrescimo_preco: "2.30" },
        { id: "5", nome: "Bacon", ativo: 0, acrescimo_preco: "3.00" },
      ],
    },
  ],
};
const line = {
  productId: "1",
  variantId: "2",
  extras: ["4"],
  quantity: 3,
  notes: "",
};
test("valores monetários são calculados em centavos sem perda decimal", () => {
  assert.equal(cents("10.10"), 1010);
  assert.equal(cents("0.01") + cents("0.02"), 3);
  assert.equal(decimal(1234), "12.34");
  assert.throws(() => cents("-1"));
  assert.throws(() => cents("1.234"));
});
test("variante substitui preço base e adicionais são cobrados por unidade", () => {
  const p = priceLine(product, line);
  assert.equal(p.unit, 1750);
  assert.equal(p.total, 5250);
});
test("variante sem preço usa preço base", () => {
  const p = priceLine(
    {
      ...product,
      variants: [{ ...product.variants[0], preco_variante: null }],
    },
    line,
  );
  assert.equal(p.unit, 1240);
});
test("variante é obrigatória quando existem opções ativas", () => {
  assert.throws(() => priceLine(product, { ...line, variantId: null }));
  assert.throws(() => priceLine(product, { ...line, variantId: "99" }));
});
test("extras inválidos, repetidos, inativos e limites são rejeitados", () => {
  for (const extras of [[], ["4", "4"], ["5"], ["99"], ["4", "5"]])
    assert.throws(() => priceLine(product, { ...line, extras }));
});
test("produto ou categoria indisponível não pode ser comprado", () => {
  assert.throws(() => priceLine({ ...product, disponivel: 0 }, line));
  assert.throws(() => priceLine({ ...product, categoryActive: 0 }, line));
});
test("grupo desativado não aceita adicionais", () => {
  assert.throws(() =>
    priceLine(
      { ...product, groups: [{ ...product.groups[0], ativo: 0 }] },
      line,
    ),
  );
});
test("produto simples pode custar zero e não exige variante", () => {
  assert.equal(
    priceLine(
      { disponivel: 1, preco_base: "0.00", variants: [], groups: [] },
      { ...line, variantId: null, extras: [] },
    ).total,
    0,
  );
});
test("status seguem fluxo e finalização exige pagamento integral", () => {
  checkTransition("recebido", "em_preparo", 100, 0);
  checkTransition("pronto", "finalizado", 100, 100);
  checkTransition("pronto", "finalizado", 0, 0);
  assert.throws(() => checkTransition("pronto", "finalizado", 100, 99));
  assert.throws(() => checkTransition("recebido", "finalizado", 100, 100));
  assert.throws(() => checkTransition("finalizado", "cancelado", 100, 0));
});
test("cancelamento exige estorno antes de cancelar pedido pago", () => {
  assert.throws(() => checkTransition("recebido", "cancelado", 100, 100));
  checkTransition("recebido", "cancelado", 100, 0);
});
test("checkout rejeita telefone, quantidades e chave inválidos", () => {
  const base = {
    lines: [line],
    phone: "11999999999",
    preference: "caixa",
    expectedTotal: 5250,
    key: "d41d7fc2-13a2-4b28-848a-363c1682b511",
  };
  assert.ok(orderSchema.safeParse(base).success);
  for (const input of [
    { ...base, phone: "123" },
    { ...base, lines: [{ ...line, quantity: 0 }] },
    { ...base, key: "x" },
    { ...base, expectedTotal: -1 },
  ])
    assert.equal(orderSchema.safeParse(input).success, false);
});
test("rotas restringem clientes, atendentes e gerentes", () => {
  const check = (guard: any, identity?: any) => {
    let error: any;
    guard({ identity }, {}, (e: any) => {
      error = e;
    });
    return error;
  };
  assert.equal(check(requireClient)?.status, 401);
  assert.equal(check(requireStaff, { clientId: "1" })?.status, 403);
  assert.equal(check(requireManager, { role: "atendente" })?.status, 403);
  assert.equal(
    check(requireStaff, { staffId: "2", role: "atendente" }),
    undefined,
  );
  assert.equal(
    check(requireManager, { staffId: "2", role: "gerente" }),
    undefined,
  );
});
