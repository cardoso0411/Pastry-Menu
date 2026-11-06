import { useState } from "react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useEffect } from "react";
import { ArrowRight, Clock, Search, ShoppingBag, Star } from "lucide-react";
import { useStore } from "../state";
import { money, toCents } from "../api";
import {
  Button,
  buttonClass,
  Empty,
  ErrorBox,
  Loading,
  Panel,
  Title,
} from "../components/ui";
import type { Product } from "../types";
const hero =
  "https://images.unsplash.com/photo-1543738066-49621e5b1f87?auto=format&fit=crop&w=1400&q=86";
export function ProductImage({
  product,
  className = "",
}: {
  product: Pick<Product, "url_imagem" | "nome">;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  return product.url_imagem && !failed ? (
    <img
      src={product.url_imagem}
      alt={product.nome}
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  ) : (
    <div
      className={`grid place-items-center bg-gold/15 text-brand ${className}`}
      role="img"
      aria-label={product.nome}
    >
      <ShoppingBag size={48} />
    </div>
  );
}
function Card({ product }: { product: Product }) {
  return (
    <Link
      to={`/produto/${product.id}`}
      className="group overflow-hidden rounded-3xl border border-line bg-paper transition hover:-translate-y-1 hover:shadow-lg"
    >
      <div className="relative">
        <ProductImage product={product} className="h-56 w-full" />
        {!product.disponivel && (
          <span className="absolute top-4 left-4 rounded-full bg-ink px-3 py-1 text-xs text-white">
            Indisponível
          </span>
        )}
      </div>
      <div className="p-6">
        <h3 className="text-2xl">{product.nome}</h3>
        <p className="mt-2 line-clamp-2 min-h-10 text-sm text-muted">
          {product.descricao}
        </p>
        <div className="mt-5 flex items-center justify-between">
          <strong className="text-lg text-brand">
            {product.variants.some((v) => v.ativo && v.preco_variante !== null)
              ? "A partir de "
              : ""}
            {money(
              Math.min(
                ...[
                  ...product.variants
                    .filter((v) => v.ativo)
                    .map((v) =>
                      toCents(v.preco_variante ?? product.preco_base),
                    ),
                  ...(!product.variants.some((v) => v.ativo)
                    ? [toCents(product.preco_base)]
                    : []),
                ],
              ),
            )}
          </strong>
          <span className="grid size-10 place-items-center rounded-full bg-brand text-white">
            <ArrowRight size={18} />
          </span>
        </div>
      </div>
    </Link>
  );
}
export function MenuPage({ home = false }: { home?: boolean }) {
  const [params] = useSearchParams();
  useEffect(() => { const id = params.get("campanha"); if (id && /^\d+$/.test(id)) sessionStorage.setItem(`pastry-campaign:${window.location.pathname.split("/")[2]}`, id); }, [params]);
  const { menu, menuError, refreshMenu } = useStore(),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState("all");
  const products =
    menu?.products.filter(
      (p) =>
        p.categoryActive &&
        (category === "all" || p.categoria_id === category) &&
        `${p.nome} ${p.descricao}`
          .toLocaleLowerCase("pt-BR")
          .includes(query.toLocaleLowerCase("pt-BR")),
    ) || [];
  return (
    <>
      {home && (
        <>
          <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-2 md:py-20">
            <div>
              <p className="mb-6 text-xs font-bold uppercase tracking-[.2em] text-brand">
                Feito na hora, do nosso jeito
              </p>
              <h1 className="text-5xl leading-[1.08] md:text-6xl lg:text-7xl">
                Crocante por fora.
                <br />
                <em className="text-brand">Irresistível</em> por dentro.
              </h1>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">
                Escolha seu pastel favorito, monte seu pedido e retire quentinho
                na {menu?.store.nome || "loja"}.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-5">
                <Link to="/cardapio" className={buttonClass}>
                  Ver cardápio <ArrowRight size={18} />
                </Link>
                <span className="flex items-center gap-2 text-sm text-muted">
                  <Clock size={18} /> Retirada no balcão
                </span>
              </div>
            </div>
            <div className="relative py-8">
              <div className="absolute inset-6 -rotate-6 rounded-[45%] bg-gold/30" />
              <img
                src={hero}
                alt="Seleção de pastéis dourados"
                className="relative h-80 w-full rotate-2 rounded-[2.5rem] object-cover shadow-xl md:h-[420px]"
              />
              <div className="absolute right-0 top-0 grid size-24 rotate-12 place-items-center rounded-full bg-gold text-center text-sm font-bold">
                feito
                <br />
                fresquinho!
              </div>
              <div className="absolute bottom-0 left-0 flex items-center gap-3 rounded-2xl border border-line bg-paper p-5 shadow-lg">
                <Star className="text-brand" />
                <span className="text-sm font-bold">
                  Seu favorito,
                  <br />
                  <span className="font-normal text-muted">
                    feito com carinho.
                  </span>
                </span>
              </div>
            </div>
          </section>
          <div className="border-y border-line bg-paper py-5 text-center text-sm font-semibold text-muted">
            Escolha com calma. Personalize do seu jeito. Retire na {menu?.store.nome || "loja"}.
          </div>
        </>
      )}
      <section className="mx-auto max-w-6xl px-5 py-12">
        <Title
          eyebrow={home ? "Da nossa cozinha para você" : menu?.store.nome || "Cardápio"}
        >
          {home ? "Encontre seu próximo favorito" : "Nosso cardápio"}
        </Title>
        <div className="mb-7 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2">
            {[{ id: "all", nome: "Todos" }, ...(menu?.categories || [])].map(
              (c) => (
                <button
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  className={`rounded-full border px-5 py-2 text-sm font-semibold ${category === c.id ? "border-brand bg-brand text-white" : "border-line bg-paper"}`}
                >
                  {c.nome}
                </button>
              ),
            )}
          </div>
          <label className="relative md:w-72">
            <span className="sr-only">Pesquisar produtos</span>
            <Search className="absolute top-3 left-3 text-muted" size={20} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="O que vai ser hoje?"
              className="pl-10!"
            />
          </label>
        </div>
        {menuError && (
          <ErrorBox message={menuError} retry={() => void refreshMenu()} />
        )}
        {!menu && !menuError ? (
          <Loading />
        ) : products.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <Card key={p.id} product={p} />
            ))}
          </div>
        ) : (
          !menuError && <Empty>Nenhum produto encontrado.</Empty>
        )}
      </section>
    </>
  );
}
export function ProductPage() {
  const { id } = useParams(),
    { menu, menuError, refreshMenu, cart, setCart } = useStore(),
    navigate = useNavigate();
  const [variant, setVariant] = useState(""),
    [extras, setExtras] = useState<string[]>([]),
    [quantity, setQuantity] = useState(1),
    [notes, setNotes] = useState(""),
    [error, setError] = useState("");
  const p = menu?.products.find((p) => p.id === id);
  if (!menu)
    return (
      <main className="mx-auto max-w-6xl px-5">
        {menuError ? (
          <ErrorBox message={menuError} retry={() => void refreshMenu()} />
        ) : (
          <Loading />
        )}
      </main>
    );
  if (!p) return <Empty>Produto não encontrado.</Empty>;
  const variants = p.variants.filter((v) => v.ativo),
    groups = p.groups.filter((g) => g.ativo),
    selectedVariant = variants.find((v) => v.id === variant),
    selectedExtras = groups.flatMap((g) =>
      g.extras.filter((e) => e.ativo && extras.includes(e.id)),
    );
  const unit =
    toCents(selectedVariant?.preco_variante ?? p.preco_base) +
    selectedExtras.reduce((s, e) => s + toCents(e.acrescimo_preco), 0);
  function add() {
    if (!p) return;
    if (variants.length && !variant) return setError("Selecione uma variante.");
    for (const g of groups) {
      const count = g.extras.filter(
        (e) => e.ativo && extras.includes(e.id),
      ).length;
      if (count < g.minimo_selecoes || count > g.maximo_selecoes)
        return setError(
          `Selecione de ${g.minimo_selecoes} a ${g.maximo_selecoes} opções em ${g.nome}.`,
        );
    }
    if (cart.length >= 50)
      return setError("O carrinho atingiu o limite de 50 itens.");
    setCart([
      ...cart,
      {
        key: crypto.randomUUID(),
        productId: p.id,
        variantId: variant || null,
        extras,
        quantity,
        notes,
        name: p.nome,
        variantName: selectedVariant?.nome || "",
        extraNames: selectedExtras.map((e) => e.nome),
        image: p.url_imagem,
        unit,
      },
    ]);
    navigate("/carrinho");
  }
  return (
    <main className="mx-auto max-w-6xl px-5 py-10">
      <Link to="/cardapio" className="text-sm font-bold text-brand">
        ← Voltar ao cardápio
      </Link>
      <div className="mt-8 grid gap-10 md:grid-cols-2">
        <ProductImage
          product={p}
          className="h-80 w-full rounded-3xl md:sticky md:top-28 md:h-[500px]"
        />
        <div>
          <Title eyebrow="Feito para você">{p.nome}</Title>
          <p className="mb-6 leading-relaxed text-muted">{p.descricao}</p>
          <p className="mb-6 text-3xl font-bold text-brand">{money(unit)}</p>
          {variants.length > 0 && (
            <fieldset className="mb-6">
              <legend className="mb-3 font-bold">Escolha sua variante</legend>
              <div className="space-y-2">
                {variants.map((v) => (
                  <label
                    key={v.id}
                    className="flex justify-between gap-3 rounded-xl border border-line bg-paper p-4"
                  >
                    <span>
                      <input
                        type="radio"
                        name="variant"
                        checked={variant === v.id}
                        onChange={() => setVariant(v.id)}
                        className="mr-3"
                      />
                      {v.nome}
                    </span>
                    <span>
                      {money(toCents(v.preco_variante ?? p.preco_base))}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {groups.map((g) => (
            <fieldset key={g.id} className="mb-6">
              <legend className="mb-3 font-bold">
                {g.nome}{" "}
                <span className="text-xs font-normal text-muted">
                  ({g.minimo_selecoes} a {g.maximo_selecoes} seleções)
                </span>
              </legend>
              {g.extras
                .filter((e) => e.ativo)
                .map((e) => (
                  <label
                    key={e.id}
                    className="mb-2 flex justify-between gap-3 rounded-xl border border-line bg-paper p-4"
                  >
                    <span>
                      <input
                        type="checkbox"
                        checked={extras.includes(e.id)}
                        onChange={() =>
                          setExtras(
                            extras.includes(e.id)
                              ? extras.filter((x) => x !== e.id)
                              : [...extras, e.id],
                          )
                        }
                        className="mr-3"
                      />
                      {e.nome}
                    </span>
                    <span>+ {money(toCents(e.acrescimo_preco))}</span>
                  </label>
                ))}
            </fieldset>
          ))}
          <label className="mb-5 block">
            Alguma observação?
            <textarea
              className="mt-2"
              value={notes}
              maxLength={500}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: sem cebola"
            />
          </label>
          {error && <ErrorBox message={error} />}
          <Panel className="flex flex-wrap items-center gap-4">
            <label className="w-24">
              Quantidade
              <input
                aria-label="Quantidade"
                type="number"
                min={1}
                max={99}
                value={quantity}
                onChange={(e) =>
                  setQuantity(
                    Math.max(1, Math.min(99, Number(e.target.value) || 1)),
                  )
                }
              />
            </label>
            <Button
              className="flex-1"
              disabled={!p.disponivel || !p.categoryActive}
              onClick={add}
            >
              {p.disponivel && p.categoryActive
                ? `Adicionar · ${money(unit * quantity)}`
                : "Indisponível"}
            </Button>
          </Panel>
        </div>
      </div>
    </main>
  );
}
