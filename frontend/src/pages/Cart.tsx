import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { api, ApiError, money, send } from "../api";
import { useStore } from "../state";
import {
  Button,
  Empty,
  ErrorBox,
  Panel,
  Title,
  buttonClass,
} from "../components/ui";
import { Login } from "./Account";
import { ProductImage } from "./Menu";
import type { Order } from "../types";
export function CartPage() {
  const { cart, setCart, cartWarning, user, authLoading } = useStore(),
    navigate = useNavigate();
  const [phone, setPhone] = useState(""),
    [preference, setPreference] = useState("caixa"),
    [notes, setNotes] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [updatedTotal, setUpdatedTotal] = useState<number | null>(null);
  const key = useRef(crypto.randomUUID()),
    fingerprint = JSON.stringify({ cart, phone, preference, notes });
  useEffect(() => {
    setPhone(user?.phone || "");
  }, [user?.phone]);
  useEffect(() => {
    key.current = crypto.randomUUID();
    setUpdatedTotal(null);
  }, [fingerprint]);
  const total = cart.reduce((s, l) => s + l.unit * l.quantity, 0);
  async function submit() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const order = await api<Order>(
        "/orders",
        send("POST", {
          lines: cart.map(
            ({ productId, variantId, extras, quantity, notes }) => ({
              productId,
              variantId,
              extras,
              quantity,
              notes,
            }),
          ),
          phone,
          preference,
          notes,
          expectedTotal: updatedTotal ?? total,
          key: key.current,
        }),
      );
      setCart([]);
      navigate(`/pedidos/${order.id}`);
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.details?.code === "PRICE_CHANGED") {
        setUpdatedTotal(e.details.total!);
        key.current = crypto.randomUUID();
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <Title eyebrow="Falta pouco">Seu pedido, do seu jeito</Title>
      {cartWarning && <ErrorBox message={cartWarning} />}{" "}
      {!cart.length ? (
        <Empty>
          <p>Seu carrinho está esperando seu favorito.</p>
          <Link className={`${buttonClass} mt-5`} to="/cardapio">
            Explorar cardápio
          </Link>
        </Empty>
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
          <Panel>
            <div className="divide-y divide-line">
              {cart.map((l) => (
                <article key={l.key} className="flex gap-4 py-5 first:pt-0">
                  <ProductImage
                    product={{ url_imagem: l.image, nome: l.name }}
                    className="size-20 shrink-0 rounded-2xl"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-xl">{l.name}</h2>
                    <p className="mt-1 text-xs text-muted">
                      {[l.variantName, ...l.extraNames]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {l.notes && (
                      <p className="mt-1 text-xs text-muted">{l.notes}</p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <label className="w-20">
                        <span className="sr-only">Quantidade de {l.name}</span>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          disabled={busy}
                          value={l.quantity}
                          onChange={(e) =>
                            setCart(
                              cart.map((x) =>
                                x.key === l.key
                                  ? {
                                      ...x,
                                      quantity: Math.max(
                                        1,
                                        Math.min(
                                          99,
                                          Number(e.target.value) || 1,
                                        ),
                                      ),
                                    }
                                  : x,
                              ),
                            )
                          }
                        />
                      </label>
                      <strong className="text-sm">
                        {money(l.unit * l.quantity)}
                      </strong>
                      <button
                        disabled={busy}
                        onClick={() =>
                          setCart(cart.filter((x) => x.key !== l.key))
                        }
                        aria-label={`Remover ${l.name}`}
                        className="ml-auto p-2 text-brand"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <Link to="/cardapio" className="text-sm font-bold text-brand">
              + Escolher mais produtos
            </Link>
          </Panel>
          <div className="space-y-5">
            <Panel>
              <h2 className="text-2xl">Resumo do pedido</h2>
              <div className="my-5 flex justify-between border-b border-line pb-5">
                <span>Total dos itens</span>
                <strong>{money(total)}</strong>
              </div>
              {updatedTotal !== null && (
                <div className="mb-5 rounded-xl bg-gold/20 p-4">
                  <strong>Novo total: {money(updatedTotal)}</strong>
                  <p className="mt-1 text-sm">
                    Os preços foram atualizados. Ao confirmar novamente, você
                    aceita este valor.
                  </p>
                </div>
              )}
              <p className="text-sm text-muted">
                Retirada no balcão · Pagamento presencial
              </p>
            </Panel>
            {!user ? (
              authLoading ? (
                <p>Verificando sua conta…</p>
              ) : (
                <Login />
              )
            ) : (
              <Panel>
                <form
                  className="space-y-5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submit();
                  }}
                >
                  <h2 className="text-2xl">Finalizar pedido</h2>
                  <p className="text-sm text-muted">
                    Olá, {user.name.split(" ")[0]}! Avisaremos o andamento por
                    aqui.
                  </p>
                  <label className="block">
                    Celular com DDD
                    <input
                      className="mt-2"
                      inputMode="tel"
                      pattern="[0-9]{11}"
                      maxLength={11}
                      required
                      disabled={busy}
                      value={phone}
                      onChange={(e) =>
                        setPhone(e.target.value.replace(/\D/g, ""))
                      }
                    />
                  </label>
                  <label className="block">
                    Preferência de pagamento
                    <select
                      className="mt-2"
                      value={preference}
                      disabled={busy}
                      onChange={(e) => setPreference(e.target.value)}
                    >
                      <option value="caixa">Pagar no caixa</option>
                      <option value="maquininha">Pagar na maquininha</option>
                    </select>
                  </label>
                  <label className="block">
                    Observações do pedido
                    <textarea
                      className="mt-2"
                      value={notes}
                      maxLength={1000}
                      disabled={busy}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </label>
                  {error && <ErrorBox message={error} />}
                  <Button disabled={busy} className="w-full">
                    {busy
                      ? "Enviando…"
                      : updatedTotal !== null
                        ? `Confirmar novo total · ${money(updatedTotal)}`
                        : `Confirmar pedido · ${money(total)}`}
                  </Button>
                </form>
              </Panel>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
