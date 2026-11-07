import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { api, ApiError, money, send, toCents } from "../api";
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
import { formatPhone, phoneDigits } from "../phone";
export function CartPage() {
  const { cart, setCart, cartWarning, user, authLoading, menu } = useStore(),
    navigate = useNavigate();
  const [phone, setPhone] = useState(""),
    [checkoutMode, setCheckoutMode] = useState<"phone" | "google">("phone"),
    [preference, setPreference] = useState("caixa"),
    [paymentMethod, setPaymentMethod] = useState("dinheiro"),
    [modality, setModality] = useState<"retirada" | "entrega">("retirada"),
    [address, setAddress] = useState(""),
    [campaigns, setCampaigns] = useState<{ id: string; titulo: string; tipo: string; valor: string; pedido_minimo: string }[]>([]),
    [campaignId, setCampaignId] = useState(""),
    [notes, setNotes] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [updatedTotal, setUpdatedTotal] = useState<number | null>(null);
  const key = useRef(crypto.randomUUID()),
    fingerprint = JSON.stringify({ cart, phone, preference, paymentMethod, modality, address, campaignId, notes, checkoutMode });
  useEffect(() => { void api<typeof campaigns>("/campaigns").then(list => { setCampaigns(list); const saved = sessionStorage.getItem(`pastry-campaign:${window.location.pathname.split("/")[2]}`); if (saved && list.some(c => c.id === saved)) setCampaignId(saved); }).catch(() => {}); }, []);
  useEffect(() => {
    setPhone(user?.phone || "");
  }, [user?.phone]);
  useEffect(() => {
    key.current = crypto.randomUUID();
    setUpdatedTotal(null);
  }, [fingerprint]);
  const total = cart.reduce((s, l) => s + l.unit * l.quantity, 0);
  const campaign = campaigns.find(c => c.id === campaignId && total >= toCents(c.pedido_minimo));
  const baseFee = modality === "entrega" ? toCents(menu?.store.taxa_entrega || "0") : 0;
  const fee = campaign?.tipo === "frete_gratis" || (modality === "entrega" && menu?.store.frete_gratis_acima != null && total >= toCents(menu.store.frete_gratis_acima)) ? 0 : baseFee;
  const discount = campaign?.tipo === "percentual" ? Math.min(total, Math.round(total * Number(campaign.valor) / 100)) : campaign?.tipo === "valor" ? Math.min(total, toCents(campaign.valor)) : 0;
  const orderTotal = total + fee - discount;
  async function submit() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const order = await api<Order>(
        checkoutMode === "phone" ? "/orders/guest" : "/orders",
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
          paymentMethod,
          modality,
          address: modality === "entrega" ? address : undefined,
          campaignId: campaignId || undefined,
          notes,
          expectedTotal: updatedTotal ?? orderTotal,
          key: key.current,
        }),
      );
      setCart([]);
      navigate(checkoutMode === "phone" ? `/pedidos/${order.id}?phone=${phone}` : `/pedidos/${order.id}`);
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
              {modality === "entrega" && <p>Taxa de entrega: {money(fee)}</p>}
              {discount > 0 && <p>Desconto: −{money(discount)}</p>}
              <strong>Total: {money(orderTotal)}</strong>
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
                {modality === "entrega" ? "Entrega no endereço informado" : "Retirada no balcão"} · Pagamento confirmado pela equipe
              </p>
            </Panel>
            <Panel>
              <h2 className="mb-4 text-2xl">Como deseja pedir?</h2>
              <div className="space-y-3">
                <label className="flex gap-3"><input type="radio" name="checkoutMode" checked={checkoutMode === "phone"} onChange={() => setCheckoutMode("phone")} /> Apenas com celular</label>
                <label className="flex gap-3"><input type="radio" name="checkoutMode" checked={checkoutMode === "google"} onChange={() => setCheckoutMode("google")} /> Com minha conta Google</label>
              </div>
              {checkoutMode === "phone" && <p className="mt-4 text-sm text-muted">Seus pedidos poderão ser consultados por qualquer pessoa que saiba seu número de celular.</p>}
            </Panel>
            {checkoutMode === "google" && !user ? (
              authLoading ? <p>Verificando sua conta…</p> : <Login />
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
                    {checkoutMode === "google" && user ? `Olá, ${user.name.split(" ")[0]}! Acompanhe o andamento por aqui.` : "Informe seu celular para identificar e acompanhar seu pedido."}
                  </p>
                  <label className="block">
                    Celular com DDD
                    <input
                      className="mt-2"
                      inputMode="tel"
                      pattern="\([0-9]{2}\) [0-9]{5}-[0-9]{4}"
                      maxLength={15}
                      placeholder="(11) 99999-9999"
                      required
                      disabled={busy}
                      value={formatPhone(phone)}
                      onChange={(e) =>
                        setPhone(phoneDigits(e.target.value))
                      }
                    />
                  </label>
                  <label className="block">
                    Modalidade
                    <select value={modality} onChange={e => setModality(e.target.value as "retirada" | "entrega")}><option value="retirada">Retirada no balcão</option><option value="entrega">Entrega</option></select>
                  </label>
                  {modality === "entrega" && <label className="block">Endereço completo de entrega<textarea required maxLength={500} value={address} onChange={e => setAddress(e.target.value)} /></label>}
                  {modality === "entrega" && total < toCents(menu?.store.pedido_minimo || "0") && <p className="text-brand">Pedido mínimo para entrega: {money(toCents(menu?.store.pedido_minimo || "0"))}</p>}
                  {campaigns.length > 0 && <label className="block">Campanha<select value={campaignId} onChange={e => setCampaignId(e.target.value)}><option value="">Sem campanha</option>{campaigns.map(c => <option key={c.id} value={c.id} disabled={total < toCents(c.pedido_minimo) || (c.tipo === "frete_gratis" && modality !== "entrega")}>{c.titulo}</option>)}</select></label>}
                  <label className="block">
                    Método de pagamento
                    <select
                      className="mt-2"
                      value={paymentMethod}
                      disabled={busy}
                      onChange={(e) => { const value = e.target.value; setPaymentMethod(value); setPreference(value === "dinheiro" ? "caixa" : "maquininha"); }}
                    >
                      <option value="dinheiro">Dinheiro</option><option value="pix">PIX</option><option value="credito">Cartão de crédito</option><option value="debito">Cartão de débito</option>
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
                        : `Confirmar pedido · ${money(orderTotal)}`}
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
