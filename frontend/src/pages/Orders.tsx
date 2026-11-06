import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, send, labels, money, toCents } from "../api";
import { useResource, useStore } from "../state";
import {
  Button,
  Empty,
  ErrorBox,
  Loading,
  Panel,
  Title,
} from "../components/ui";
import type { Order } from "../types";
export function OrderList({ admin = false, guestPhone }: { admin?: boolean; guestPhone?: string }) {
  const { data, error, loading, refresh } = useResource<Order[]>(
      admin ? "/admin/orders" : guestPhone ? `/orders/guest?phone=${guestPhone}` : "/orders",
      true,
    ),
    [filter, setFilter] = useState("all");
  const list =
    data?.filter((o) => filter === "all" || o.situacao === filter) || [];
  return (
    <>
      <Title eyebrow={admin ? "Operação" : "Seus momentos na Estrela"}>
        {admin ? "Pedidos recebidos" : "Meus pedidos"}
      </Title>
      <div className="mb-5 max-w-xs">
        <label>
          Filtrar por status
          <select
            className="mt-2"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Todos os pedidos</option>
            {Object.entries(labels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <ErrorBox message={error} retry={refresh} />}{" "}
      {loading ? (
        <Loading />
      ) : !list.length ? (
        <Empty>Nenhum pedido nesta seleção.</Empty>
      ) : (
        <div className="space-y-3">
          {list.map((o) => (
            <Link
              key={o.id}
              to={admin ? `/admin/pedidos/${o.id}` : guestPhone ? `/pedidos/${o.id}?phone=${guestPhone}` : `/pedidos/${o.id}`}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-paper p-5 transition hover:border-brand"
            >
              <div>
                <strong>Pedido #{o.numero_pedido}</strong>
                <p className="mt-1 text-xs text-muted">
                  {new Date(o.criado_em).toLocaleString("pt-BR")}
                  {admin && ` · ${o.celular_cliente}`}
                </p>
              </div>
              <span className="rounded-full bg-gold/20 px-4 py-2 text-xs font-bold">
                {labels[o.situacao]}
              </span>
              <strong className="text-brand">
                {money(toCents(o.valor_total))} →
              </strong>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
const next: Record<string, string[]> = {
  recebido: ["em_preparo"],
  em_preparo: ["pronto"],
  pronto: ["cliente_avisado", "em_entrega", "finalizado"],
  cliente_avisado: ["finalizado"],
  em_entrega: ["entregue"],
  entregue: ["finalizado"],
};
export function OrderDetail({ admin = false, guestPhone }: { admin?: boolean; guestPhone?: string }) {
  const { user } = useStore();
  const [rating, setRating] = useState(5), [comment, setComment] = useState(""), [reviewMessage, setReviewMessage] = useState("");
  const { id } = useParams(),
    {
      data: o,
      error,
      loading,
      refresh,
    } = useResource<Order>(admin ? `/admin/orders/${id}` : guestPhone ? `/orders/guest/${id}?phone=${guestPhone}` : `/orders/${id}`, true),
    [actionError, setActionError] = useState(""),
    [busy, setBusy] = useState(false),
    [method, setMethod] = useState("dinheiro");
  async function act(path: string, data: unknown, verb = "POST") {
    setBusy(true);
    setActionError("");
    try {
      await api(`/admin/orders/${id}/${path}`, send(verb, data));
      refresh();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <Loading />;
  if (!o)
    return (
      <ErrorBox message={error || "Pedido não encontrado."} retry={refresh} />
    );
  const paid = o.payments?.some((p) => p.situacao === "pago"),
    closed = ["finalizado", "cancelado"].includes(o.situacao);
  return (
    <>
      <Link
        className="text-sm font-bold text-brand"
        to={admin ? "/admin/pedidos" : guestPhone ? `/pedidos?phone=${guestPhone}` : "/pedidos"}
      >
        ← Voltar aos pedidos
      </Link>
      <div className="mt-6">
        <Title eyebrow={o.modalidade === "entrega" ? "Entrega" : "Retirada no balcão"}>Pedido #{o.numero_pedido}</Title>
      </div>
      {error && <ErrorBox message={error} retry={refresh} />}
      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel>
          <span className="inline-block rounded-full bg-gold/25 px-4 py-2 text-sm font-bold">
            {labels[o.situacao]}
          </span>
          <p className="my-4 text-sm text-muted">
            {new Date(o.criado_em).toLocaleString("pt-BR")}
          </p>
          {o.items?.map((i) => (
            <div
              key={i.id}
              className="flex justify-between gap-4 border-t border-line py-4"
            >
              <div>
                <strong>
                  {i.quantidade}× {i.nome_produto_registrado}
                </strong>
                <p className="mt-1 text-sm text-muted">
                  {[
                    i.nome_variante_registrada,
                    ...i.extras.map((e) => e.nome_adicional_registrado),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {i.observacoes && (
                  <p className="text-sm text-muted">{i.observacoes}</p>
                )}
              </div>
              <span className="whitespace-nowrap">
                {money(toCents(i.valor_total_item))}
              </span>
            </div>
          ))}
          <div className="mt-3 flex justify-between border-t border-line pt-5 text-xl font-bold">
            <span>Total</span>
            <span>{money(toCents(o.valor_total))}</span>
          </div>
          {o.observacoes && (
            <p className="mt-5 rounded-xl bg-cream p-4 text-sm">
              {o.observacoes}
            </p>
          )}
          <p className="mt-5 text-sm text-muted">
            Celular: {o.celular_cliente} ·{" "}
            {o.metodo_solicitado || (o.preferencia_pagamento === "caixa"
              ? "Pagar no caixa"
              : "Pagar na maquininha")}
          </p>
          {o.modalidade === "entrega" && <p>Endereço: {o.endereco_entrega} · Taxa: {money(toCents(o.taxa_entrega || "0"))}</p>}
          <p className="mt-3 text-sm font-semibold">
            {paid
              ? "Pagamento confirmado"
              : toCents(o.valor_total) === 0
                ? "Sem valor a pagar"
                : "Pagamento presencial pendente"}
          </p>
          {o.payments?.map((p) => (
            <p key={p.id} className="mt-1 text-xs text-muted">
              {p.metodo} · {p.situacao} · {money(toCents(p.valor))}
            </p>
          ))}
        </Panel>
        <div className="space-y-5">
          {admin && !closed && (
            <Panel>
              <h2 className="mb-4 text-2xl">Operar pedido</h2>
              {actionError && <ErrorBox message={actionError} />}
              <div className="flex flex-wrap gap-2">
                {next[o.situacao]?.filter(s => o.modalidade === "entrega" ? s !== "cliente_avisado" && (s !== "finalizado" || o.situacao === "entregue") : !["em_entrega", "entregue"].includes(s)).map((s) => (
                  <Button
                    disabled={
                      busy ||
                      (s === "finalizado" &&
                        !paid &&
                        toCents(o.valor_total) > 0)
                    }
                    key={s}
                    onClick={() => void act("status", { status: s }, "PATCH")}
                  >
                    {labels[s]}
                  </Button>
                ))}
              </div>
              <div className="my-5 border-y border-line py-5">
                {!paid && toCents(o.valor_total) > 0 ? (
                  <>
                    <label>
                      Método recebido
                      <select
                        className="my-3"
                        value={method}
                        onChange={(e) => setMethod(e.target.value)}
                      >
                        <option value="dinheiro">Dinheiro</option>
                        <option value="pix">Pix presencial</option>
                        <option value="credito">Crédito</option>
                        <option value="debito">Débito</option>
                      </select>
                    </label>
                    <Button
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            "Confirmar que o valor total foi recebido presencialmente?",
                          )
                        )
                          void act("payment", { method });
                      }}
                    >
                      Confirmar recebimento
                    </Button>
                  </>
                ) : paid ? (
                  <button
                    disabled={busy}
                    className="text-sm font-bold text-brand underline"
                    onClick={() => {
                      if (
                        window.confirm(
                          "O dinheiro já foi devolvido ao cliente? Confirme para registrar o estorno.",
                        )
                      )
                        void act("payment", { method, refund: true });
                    }}
                  >
                    Registrar estorno presencial
                  </button>
                ) : (
                  <p>Pedido sem cobrança.</p>
                )}
              </div>
              <button
                className="text-sm font-bold text-brand"
                disabled={busy || paid}
                onClick={() => {
                  if (window.confirm("Cancelar este pedido?"))
                    void act("status", { status: "cancelado" }, "PATCH");
                }}
              >
                Cancelar pedido
              </button>
              {paid && (
                <p className="mt-2 text-xs text-muted">
                  Para cancelar, registre o estorno primeiro.
                </p>
              )}
            </Panel>
          )}
          <Panel>
            <h2 className="mb-5 text-2xl">Acompanhe por aqui</h2>
            <p className="mb-5 text-xs text-muted">
              Atualização automática a cada 10 segundos.
            </p>
            <ol className="space-y-5 border-l-2 border-gold pl-5">
              {o.history?.map((h) => (
                <li key={h.id}>
                  <strong className="text-sm">{labels[h.situacao_nova]}</strong>
                  {h.observacao && (
                    <p className="mt-1 text-xs text-muted">{h.observacao}</p>
                  )}
                  <p className="text-xs text-muted">
                    {new Date(h.criado_em).toLocaleString("pt-BR")}
                  </p>
                </li>
              ))}
            </ol>
          </Panel>
          {!admin && !guestPhone && user && o.situacao === "finalizado" && <Panel><h2 className="text-2xl">Avalie sua experiência</h2><form onSubmit={async e => { e.preventDefault(); try { await api("/reviews", send("POST", { orderId: o.id, rating, comment })); setReviewMessage("Avaliação registrada. Obrigado!"); } catch (e) { setReviewMessage((e as Error).message); } }}><label>Nota<select value={rating} onChange={e => setRating(Number(e.target.value))}>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} estrelas</option>)}</select></label><label>Comentário<textarea maxLength={1000} value={comment} onChange={e => setComment(e.target.value)}/></label><Button>Avaliar</Button><p role="status">{reviewMessage}</p></form></Panel>}
        </div>
      </div>
    </>
  );
}
