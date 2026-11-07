import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, CakeSlice, Coffee, Flame, Grid2X2, MoreHorizontal, Plus, Search, ShoppingBag, Star, Utensils } from "lucide-react";
import { api, money, toCents } from "../api";
import { useStore } from "../state";
import type { Product } from "../types";
import { ProductImage } from "./Menu";
import { StoreFooter, StoreHeader } from "./StoreChrome";
import "./catalog.css";

type Campaign = { id: string; titulo: string; descricao: string | null; tipo: string; valor: string; pedido_minimo: string };
type DirectoryStore = { id: string; nome: string; slug: string; descricao: string | null; url_imagem: string | null; recomendada: number; nota: string | null; avaliacoes: number; tempo_min: number | null; tempo_max: number | null; taxa_entrega: string; pedido_minimo: string };
const categoryIcons = [Utensils, Flame, ShoppingBag, CakeSlice, Coffee, Grid2X2];

function priceOf(product: Product) {
  const prices = product.variants.filter(v => v.ativo).map(v => toCents(v.preco_variante ?? product.preco_base));
  return { amount: Math.min(...(prices.length ? prices : [toCents(product.preco_base)])), from: prices.length > 0 };
}

function CatalogCard({ product, slug, storeName, category }: { product: Product; slug: string; storeName: string; category: string }) {
  const price = priceOf(product);
  const path = `/lojas/${slug}/produto/${product.id}`;
  return <article className="catalog-product-card">
    <Link to={path} className="catalog-product-photo"><ProductImage product={product}/></Link>
    <div className="catalog-product-body">
      <div className="catalog-product-meta"><span>{category || "Cardápio"}</span><span>{storeName}</span></div>
      <Link to={path}><h3>{product.nome}</h3></Link>
      {product.descricao && <p>{product.descricao}</p>}
      <div className="catalog-product-bottom"><div><small>{price.from ? "A partir de" : "Preço unitário"}</small><strong>{money(price.amount)}</strong></div><Link to={path} className="catalog-product-add" aria-label={`Ver detalhes de ${product.nome}`}><Plus size={19}/></Link></div>
    </div>
  </article>;
}

function RecommendedPhoto({ store }: { store: DirectoryStore }) {
  const [failed, setFailed] = useState(false);
  return store.url_imagem && !failed ? <img src={store.url_imagem} alt="" onError={() => setFailed(true)}/> : <span className="catalog-recommended-placeholder"><Utensils size={27}/></span>;
}

export function CatalogPage() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const { menu, menuError, refreshMenu } = useStore();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [view, setView] = useState<"all" | "popular" | "offers">("all");
  const [sort, setSort] = useState<"popular" | "price" | "name">("popular");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [recommended, setRecommended] = useState<DirectoryStore[]>([]);

  useEffect(() => {
    void api<Campaign[]>("/campaigns").then(setCampaigns).catch(() => setCampaigns([]));
    void fetch("/api/stores", { credentials: "same-origin" }).then(r => r.ok ? r.json() : Promise.reject()).then((data: { stores: DirectoryStore[] }) => setRecommended(data.stores.filter(s => s.recomendada).slice(0, 3))).catch(() => setRecommended([]));
  }, [slug]);
  useEffect(() => {
    const campaignId = params.get("campanha");
    if (campaignId && /^\d+$/.test(campaignId) && campaigns.some(c => c.id === campaignId)) {
      sessionStorage.setItem(`pastry-campaign:${slug}`, campaignId);
    }
  }, [campaigns, params, slug]);

  const products = useMemo(() => menu?.products.filter(p => p.categoryActive && p.disponivel) || [], [menu]);
  const rank = menu?.popularProductIds || [];
  const popularProducts = rank.length ? rank.map(id => products.find(p => p.id === id)).filter((p): p is Product => !!p) : products.slice(0, 4);
  const popularTitle = rank.length && popularProducts.length ? "Mais pedidos" : "Sugestões da loja";
  const categoryName = (id: string | null) => menu?.categories.find(c => c.id === id)?.nome || "";
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  const matches = (p: Product) => `${p.nome} ${p.descricao || ""}`.toLocaleLowerCase("pt-BR").includes(normalized);
  const sorted = (items: Product[]) => [...items].sort((a, b) => sort === "price" ? priceOf(a).amount - priceOf(b).amount : sort === "name" ? a.nome.localeCompare(b.nome, "pt-BR") : (rank.indexOf(a.id) < 0 ? rank.length : rank.indexOf(a.id)) - (rank.indexOf(b.id) < 0 ? rank.length : rank.indexOf(b.id)));
  const sections = [
    ...(!category && (view === "all" || view === "popular") && popularProducts.length ? [{ id: "popular", title: popularTitle, items: sorted(popularProducts.filter(matches)) }] : []),
    ...(view === "all" ? (menu?.categories || []).filter(c => !category || category === c.id).map(c => ({ id: `category-${c.id}`, title: c.nome, items: sorted(products.filter(p => p.categoria_id === c.id && matches(p))) })) : []),
    ...(!category && view === "all" ? [{ id: "other", title: "Outros produtos", items: sorted(products.filter(p => (!p.categoria_id || !menu?.categories.some(c => c.id === p.categoria_id)) && matches(p))) }] : []),
  ].filter(s => s.items.length);
  const categoryList = menu?.categories || [];

  return <div className="storefront-page catalog-page">
    <a className="visually-hidden-focusable" href="#catalog-main">Pular para conteúdo</a>
    <StoreHeader slug={slug}/>
    <main id="catalog-main">
      <section className="catalog-categories"><div className="catalog-container"><p className="catalog-eyebrow">MENU DE DÁ ÁGUA NA BOCA</p><h2>Navegue por categorias</h2><div className="catalog-rule"/><div className="catalog-category-track">
        {(showAllCategories ? categoryList : categoryList.slice(0, 6)).map((c, i) => { const Icon = categoryIcons[i % categoryIcons.length]; return <button key={c.id} className={`catalog-category-tile ${category === c.id ? "selected" : ""}`} onClick={() => { setCategory(category === c.id ? null : c.id); setView("all"); }} aria-pressed={category === c.id}><span><Icon size={21}/></span><b>{c.nome}<small>Explore os sabores</small></b></button>; })}
        {categoryList.length > 6 && <button className="catalog-category-tile" onClick={() => setShowAllCategories(!showAllCategories)} aria-expanded={showAllCategories}><span><MoreHorizontal size={22}/></span><b>{showAllCategories ? "Ver menos" : "Ver mais"}<small>Todas as categorias</small></b></button>}
        {!menu && !menuError && <p>Carregando categorias…</p>}
      </div></div></section>
      <div className="catalog-container catalog-main-content">
        <section className="catalog-spotlight" aria-labelledby="catalog-title"><span>✦ ESCOLHA SEM PRESSA</span><h1 id="catalog-title">Nosso cardápio</h1><p>Explore os sabores preparados por {menu?.store.nome || "esta loja"}.</p><label className="catalog-search"><Search size={19}/><span className="visually-hidden">Buscar produtos</span><input value={query} onChange={e => { setQuery(e.target.value); setView("all"); setCategory(null); }} placeholder="Buscar produtos"/></label><div className="catalog-view-tabs"><button className={view === "all" && !category ? "active" : ""} onClick={() => { setView("all"); setCategory(null); }}>Todos</button><button className={view === "popular" ? "active" : ""} onClick={() => { setView("popular"); setCategory(null); }}>{popularTitle}</button>{campaigns.length > 0 && <button className={view === "offers" ? "active" : ""} onClick={() => { setView("offers"); setCategory(null); }}>Em promoção</button>}{category && <button className="active" onClick={() => setCategory(null)}>{categoryName(category)} ×</button>}</div></section>
        <div className="catalog-sort"><label htmlFor="catalog-sort">Ordenar por:</label><select id="catalog-sort" value={sort} onChange={e => setSort(e.target.value as "popular" | "price" | "name")}><option value="popular">Mais pedidos</option><option value="price">Menor preço</option><option value="name">Nome</option></select></div>
        {view === "all" && recommended.length > 0 && !query && !category && <section className="catalog-recommended" aria-labelledby="recommended-title"><div className="catalog-section-head"><h2 id="recommended-title">Lojas recomendadas</h2><Link to="/#lojas">Ver todas</Link></div><div className="catalog-recommended-grid">{recommended.map(s => <Link to={`/lojas/${s.slug}`} className="catalog-recommended-card" key={s.id}><RecommendedPhoto store={s}/><div><h3>{s.nome}</h3>{s.nota && <small><Star size={12} fill="currentColor"/> {s.nota} ({s.avaliacoes})</small>}{s.tempo_min != null && <small>{s.tempo_min}–{s.tempo_max || s.tempo_min} min</small>}{s.descricao && <p>{s.descricao}</p>}</div><footer><span>Entrega {toCents(s.taxa_entrega) ? money(toCents(s.taxa_entrega)) : "grátis"}</span>{toCents(s.pedido_minimo) > 0 && <span>Mín. {money(toCents(s.pedido_minimo))}</span>}</footer></Link>)}</div></section>}
        {campaigns.length > 0 && (view === "all" || view === "offers") && <section className="catalog-offers" aria-labelledby="offers-title"><div className="catalog-section-head"><div><span className="catalog-kicker">OFERTAS ATIVAS</span><h2 id="offers-title">Em promoção</h2></div></div><div className="catalog-offer-grid">{campaigns.map(c => <article key={c.id}><span>✦ Oferta da loja</span><h3>{c.titulo}</h3>{c.descricao && <p>{c.descricao}</p>}{toCents(c.pedido_minimo) > 0 && <small>Pedido mínimo: {money(toCents(c.pedido_minimo))}</small>}<Link to={`/lojas/${slug}/carrinho`} onClick={() => sessionStorage.setItem(`pastry-campaign:${slug}`, c.id)}>Aplicar no pedido <ArrowRight size={15}/></Link></article>)}</div></section>}
        {menuError && <div className="catalog-status" role="alert">{menuError} <button onClick={() => void refreshMenu()}>Tentar novamente</button></div>}
        {!menu && !menuError && <p className="catalog-status" role="status">Carregando cardápio…</p>}
        {menu && view !== "offers" && !sections.length && <p className="catalog-status">{products.length ? "Nenhum produto encontrado." : "Esta loja ainda não tem produtos disponíveis."}</p>}
        {menu && view === "offers" && !campaigns.length && <p className="catalog-status">Nenhuma promoção ativa no momento.</p>}
        <div className="catalog-sections">{sections.map(section => { const allVisible = expanded.includes(section.id) || !!query || !!category; const items = allVisible ? section.items : section.items.slice(0, 4); return <section className="catalog-product-section" key={section.id} id={section.id}><div className="catalog-section-head"><div><span className="catalog-kicker">{section.id === "popular" ? "OS QUERIDINHOS" : "SABORES DA LOJA"}</span><h2>{section.title}</h2></div>{section.items.length > 4 && !query && <button onClick={() => setExpanded(v => allVisible ? v.filter(id => id !== section.id) : [...v, section.id])}>{allVisible ? "Ver menos" : "Ver cardápio completo"} <ArrowRight size={14}/></button>}</div><div className="catalog-product-track">{items.map(p => <CatalogCard key={p.id} product={p} slug={slug} storeName={menu?.store.nome || "Loja"} category={categoryName(p.categoria_id)}/>)}</div></section>; })}</div>
      </div>
    </main>
    <StoreFooter slug={slug} telephone={menu?.store.telefone}/>
  </div>;
}
