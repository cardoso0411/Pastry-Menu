import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, Clock3, Heart, Info, MapPin, Plus, Search, ShoppingBag, Star, Tag, Utensils } from "lucide-react";
import { api, money, toCents } from "../api";
import { BrandLogo } from "../components/ui";
import { useStore } from "../state";
import type { Product } from "../types";
import { ProductImage } from "./Menu";
import "./storefront.css";

type Campaign = { id: string; titulo: string; descricao: string | null; tipo: string; valor: string; pedido_minimo: string };
type Review = { nota: number; comentario: string | null; nome: string; criado_em: string };

function productPrice(product: Product) {
  const prices = product.variants.filter(v => v.ativo).map(v => toCents(v.preco_variante ?? product.preco_base));
  return { value: Math.min(...(prices.length ? prices : [toCents(product.preco_base)])), from: prices.length > 0 };
}

export function StorefrontPage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const { menu, menuError, refreshMenu, cart, user } = useStore();
  const [query, setQuery] = useState("");
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [favorite, setFavorite] = useState(false);
  const [favoriteError, setFavoriteError] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [showReviews, setShowReviews] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    void api<Campaign[]>("/campaigns").then(setCampaigns).catch(() => setCampaigns([]));
    void api<Review[]>("/reviews").then(setReviews).catch(() => setReviews([]));
    void api<{ accountId: string } | null>("/global/auth/me").then(account => {
      if (account) void api<{ slug: string }[]>("/global/favorites").then(items => setFavorite(items.some(item => item.slug === slug))).catch(() => {});
    }).catch(() => {});
  }, [slug]);

  const products = useMemo(() => menu?.products.filter(p => p.categoryActive && p.disponivel) || [], [menu]);
  const popular = useMemo(() => {
    const ranked = (menu?.popularProductIds || []).map(id => products.find(p => p.id === id)).filter((p): p is Product => !!p);
    return ranked.length ? ranked : products.slice(0, 4);
  }, [menu, products]);
  const hasRanking = (menu?.popularProductIds || []).some(id => products.some(p => p.id === id));
  const sections = [
    ...(popular.length ? [{ id: "popular", title: hasRanking ? "Mais Pedidos" : "Sugestões da loja", items: popular }] : []),
    ...(menu?.categories || []).map(c => ({ id: `category-${c.id}`, title: c.nome, items: products.filter(p => p.categoria_id === c.id) })).filter(s => s.items.length),
    ...(() => { const uncategorized = products.filter(p => !p.categoria_id || !menu?.categories.some(c => c.id === p.categoria_id)); return uncategorized.length ? [{ id: "other", title: "Outros produtos", items: uncategorized }] : []; })(),
  ];
  const search = query.trim().toLocaleLowerCase("pt-BR");
  const visibleSections = sections.map(s => ({ ...s, items: s.items.filter(p => `${p.nome} ${p.descricao || ""}`.toLocaleLowerCase("pt-BR").includes(search)) })).filter(s => s.items.length);
  const store = menu?.store;
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);

  async function toggleFavorite() {
    setFavoriteError("");
    try {
      const account = await api<{ accountId: string } | null>("/global/auth/me");
      if (!account) { navigate(`/lojas/${slug}/conta`); return; }
      await api(`/global/favorites/${slug}`, { method: favorite ? "DELETE" : "POST" });
      setFavorite(!favorite);
    } catch (error) { setFavoriteError((error as Error).message); }
  }

  return <div className="storefront-page">
    <a className="visually-hidden-focusable" href="#storefront-main">Pular para conteúdo</a>
    <header className="storefront-header"><div className="storefront-header-inner">
      <Link to="/" aria-label="Pastry Menu, início"><BrandLogo onRed /></Link>
      <nav aria-label="Navegação principal" className="storefront-nav">
        <Link to="/">Início</Link><Link to={`/lojas/${slug}/cardapio`}>Cardápio</Link><Link to={`/lojas/${slug}/pedidos`}>Meus pedidos</Link><Link to={`/lojas/${slug}/conta`}>Minha Área</Link>
      </nav>
      <div className="storefront-header-actions"><Link className="storefront-cart" to={`/lojas/${slug}/carrinho`} aria-label={`Carrinho, ${count} itens`}><ShoppingBag size={19}/><span>{count}</span></Link><Link className="storefront-login" to={`/lojas/${slug}/conta`}>{user ? "Minha conta" : "Entrar / Cadastrar"}</Link></div>
    </div></header>
    <main id="storefront-main">
      <div className={`storefront-hero ${store?.url_imagem && !imageFailed ? "has-image" : ""}`}>
        {store?.url_imagem && !imageFailed ? <img src={store.url_imagem} alt="" onError={() => setImageFailed(true)}/> : <div className="storefront-hero-placeholder"><Utensils size={88}/></div>}
        <div className="storefront-hero-inner"><Link className="storefront-back" to="/"><ArrowLeft size={16}/> Voltar às lojas</Link><button className="storefront-hero-heart" onClick={() => void toggleFavorite()} aria-label={favorite ? "Remover loja dos favoritos" : "Adicionar loja aos favoritos"} aria-pressed={favorite}><Heart size={19} fill={favorite ? "currentColor" : "none"}/></button></div>
      </div>
      <div className="storefront-content">
        <section className="storefront-store-card" aria-label="Informações da loja">
          <div className="storefront-store-main"><div className="storefront-avatar">{store?.url_imagem && !imageFailed ? <img src={store.url_imagem} alt=""/> : <Utensils size={34}/>}</div><div className="storefront-store-copy">
            <div className="storefront-badges">{store && <span>✹ Loja cadastrada</span>}</div>
            <h1>{store?.nome || "Loja"}</h1>
            {store?.descricao && <p>{store.descricao}</p>}
            {store?.avaliacoes ? <div className="storefront-rating"><Star size={15} fill="currentColor"/> {store.nota} <span>({store.avaliacoes} avaliações)</span></div> : null}
          </div><div className="storefront-store-actions"><button onClick={() => setShowInfo(!showInfo)} aria-expanded={showInfo}><Info size={16}/> Mais informações</button>{store?.avaliacoes ? <button onClick={() => setShowReviews(!showReviews)} aria-expanded={showReviews}><Star size={16}/> Avaliações</button> : null}</div></div>
          <div className="storefront-facts">
            {store?.tempo_min != null && <div><Clock3 size={19}/><span>Tempo estimado<strong>{store.tempo_min}{store.tempo_max != null && store.tempo_max !== store.tempo_min ? ` – ${store.tempo_max}` : ""} min</strong></span></div>}
            {store && <div><MapPin size={19}/><span>Entrega<strong>{toCents(store.taxa_entrega) === 0 ? "Grátis" : money(toCents(store.taxa_entrega))}</strong></span></div>}
            {store && toCents(store.pedido_minimo) > 0 && <div><ShoppingBag size={19}/><span>Pedido mínimo<strong>{money(toCents(store.pedido_minimo))}</strong></span></div>}
          </div>
          {showInfo && <div className="storefront-detail-panel"><h2>Mais informações</h2>{store?.descricao && <p>{store.descricao}</p>}{store?.telefone && <p>Contato: <a href={`tel:${store.telefone.replace(/\D/g, "")}`}>{store.telefone}</a></p>}{store?.frete_gratis_acima && <p>Entrega grátis a partir de {money(toCents(store.frete_gratis_acima))}.</p>}</div>}
          {showReviews && <div className="storefront-detail-panel"><h2>Avaliações</h2>{reviews.length ? reviews.map((r, i) => <article key={i}><strong>{r.nome} · {r.nota} ★</strong>{r.comentario && <p>{r.comentario}</p>}</article>) : <p>Nenhuma avaliação disponível.</p>}</div>}
          {favoriteError && <p role="alert" className="storefront-error">{favoriteError}</p>}
        </section>
        <div className="storefront-tools"><label className="storefront-search"><Search size={18}/><span className="visually-hidden">Buscar no cardápio</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder={`Buscar no cardápio ${store?.nome ? `da ${store.nome}` : "da loja"}`}/></label><div className="storefront-chips">{visibleSections.map(s => <a href={`#${s.id}`} key={s.id}>{s.title}</a>)}</div></div>
        {campaigns.length > 0 && <div className="storefront-campaigns">{campaigns.map(c => <Link key={c.id} to={`/lojas/${slug}/cardapio?campanha=${c.id}`}><Tag size={21}/><span><strong>{c.titulo}</strong>{c.descricao && <small>{c.descricao}</small>}</span><b>Aproveitar oferta</b></Link>)}</div>}
        {menuError && <div className="storefront-message" role="alert">{menuError} <button onClick={() => void refreshMenu()}>Tentar novamente</button></div>}
        {!menu && !menuError && <p className="storefront-message" role="status">Carregando cardápio…</p>}
        {menu && !products.length && <p className="storefront-message">Esta loja ainda não tem produtos disponíveis.</p>}
        {menu && search && !visibleSections.length && <p className="storefront-message">Nenhum produto encontrado para “{query}”.</p>}
        <div className="storefront-sections">{visibleSections.map(section => {
          const isExpanded = expanded.includes(section.id) || !!search;
          const items = isExpanded ? section.items : section.items.slice(0, 4);
          return <section id={section.id} className="storefront-section" key={section.id}><div className="storefront-section-heading"><div><h2>{section.title}</h2><p>{section.id === "popular" ? hasRanking ? "Os favoritos de quem já pediu nesta loja." : "Uma seleção do cardápio para começar." : `Explore ${section.title.toLocaleLowerCase("pt-BR")}.`}</p></div>{section.items.length > 4 && !search && <button onClick={() => setExpanded(v => isExpanded ? v.filter(id => id !== section.id) : [...v, section.id])}>{isExpanded ? "Ver menos" : "Ver mais"}<ChevronDown className={isExpanded ? "rotated" : ""} size={16}/></button>}</div><div className="storefront-product-grid">{items.map(p => {
            const price = productPrice(p);
            return <article className="storefront-product" key={p.id}><Link to={`/lojas/${slug}/produto/${p.id}`} className="storefront-product-image"><ProductImage product={p}/></Link><div className="storefront-product-copy"><Link to={`/lojas/${slug}/produto/${p.id}`}><h3>{p.nome}</h3></Link>{p.descricao && <p>{p.descricao}</p>}<div className="storefront-product-bottom"><strong>{price.from && <small>A partir de </small>}{money(price.value)}</strong><Link to={`/lojas/${slug}/produto/${p.id}`} aria-label={`Ver detalhes de ${p.nome}`} className="storefront-add"><Plus size={18}/></Link></div></div></article>;
          })}</div></section>;
        })}</div>
      </div>
    </main>
    <footer className="storefront-footer"><div className="storefront-footer-inner"><div><BrandLogo onRed/><p>Tradição e paixão por sabores preparados a cada pedido.</p></div><div><h2>Contato</h2>{store?.telefone ? <a href={`tel:${store.telefone.replace(/\D/g, "")}`}>{store.telefone}</a> : <p>Conheça o cardápio da loja.</p>}</div><div><h2>Sua visita</h2><Link to="/">Todas as lojas</Link><Link to={`/lojas/${slug}/pedidos`}>Meus pedidos</Link><Link to={`/lojas/${slug}/conta`}>Minha Área</Link></div></div><div className="storefront-footer-bottom">© {new Date().getFullYear()} Pastry Menu. Todos os direitos reservados.</div></footer>
  </div>;
}
