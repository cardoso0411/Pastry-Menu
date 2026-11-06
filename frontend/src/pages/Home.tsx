import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Heart, ShoppingBag, SlidersHorizontal, Star, Utensils, Award, Sandwich, CakeSlice, Coffee } from "lucide-react";
import { api, money, toCents } from "../api";
import { BrandLogo } from "../components/ui";

type Campaign = { id: string; estabelecimento_id: string; titulo: string; descricao: string | null; url_imagem: string | null; tipo: string; valor: string };
type Store = { id: string; nome: string; slug: string; descricao: string | null; url_imagem: string | null; tempo_min: number | null; tempo_max: number | null; taxa_entrega: string; pedido_minimo: string; recomendada: number; nota: string | null; avaliacoes: number; recomendacao: number | null; categories: string[]; campaigns: Campaign[] };
type Directory = { stores: Store[]; categories: string[]; campaigns: Campaign[] };
const icons = [Utensils, Award, Sandwich, CakeSlice, Coffee];
export function HomePage() {
  const [data, setData] = useState<Directory | null>(null), [error, setError] = useState(""), [category, setCategory] = useState(""), [sort, setSort] = useState("recommended"), [favoritesOnly, setFavoritesOnly] = useState(false), [favorites, setFavorites] = useState<string[]>([]), [signedIn, setSignedIn] = useState(false), [slide, setSlide] = useState(0);
  const load = () => api<Directory>("/stores").then(setData).catch(e => setError(e.message));
  useEffect(() => { void load(); void api<{ accountId: string } | null>("/global/auth/me").then(a => { setSignedIn(!!a); if (a) void api<{ slug: string }[]>("/global/favorites").then(v => setFavorites(v.map(x => x.slug))); }); }, []);
  const stores = useMemo(() => {
    const result = (data?.stores || []).filter(s => (!category || s.categories.some(c => c.toLocaleLowerCase("pt-BR") === category.toLocaleLowerCase("pt-BR"))) && (!favoritesOnly || favorites.includes(s.slug)));
    return [...result].sort((a, b) => sort === "name" ? a.nome.localeCompare(b.nome, "pt-BR") : sort === "rating" ? Number(b.nota || 0) - Number(a.nota || 0) : Number(b.recomendada) - Number(a.recomendada) || Number(b.nota || 0) - Number(a.nota || 0));
  }, [data, category, sort, favoritesOnly, favorites]);
  const first = data?.stores[0]?.slug;
  async function toggleFavorite(slug: string) {
    if (!signedIn) { window.location.href = `/lojas/${slug}/conta`; return; }
    const active = favorites.includes(slug);
    await api(`/global/favorites/${slug}`, { method: active ? "DELETE" : "POST" });
    setFavorites(v => active ? v.filter(x => x !== slug) : [...v, slug]);
  }
  const campaigns = data?.campaigns || [];
  return <div className="market-page">
    <a className="visually-hidden-focusable" href="#main-content">Pular para conteúdo</a>
    <header className="market-header"><div className="container-xl d-flex align-items-center justify-content-between gap-3 py-3 flex-wrap">
      <Link to="/" className="market-logo" aria-label="Pastry Menu, início"><BrandLogo onRed /></Link>
      <nav className="market-nav" aria-label="Navegação principal"><Link to="/">Início</Link><Link to={first ? `/lojas/${first}/cardapio` : "/#lojas"}>Cardápio</Link><Link to={first ? `/lojas/${first}/pedidos` : "/#lojas"}>Meus pedidos</Link><Link to={first ? `/lojas/${first}/conta` : "/#lojas"}>Minha Área</Link></nav>
      <div className="d-flex align-items-center gap-3"><Link className="market-cart" to={first ? `/lojas/${first}/carrinho` : "/#lojas"} aria-label="Carrinho"><ShoppingBag size={19}/></Link><Link className="market-login" to={first ? `/lojas/${first}/conta` : "/#lojas"}>{signedIn ? "Minha conta" : "Entrar / Cadastrar"}</Link></div>
    </div></header>
    <main id="main-content"><section className="market-categories container-xl py-4"><p className="eyebrow mb-1">MENU DE DÁ ÁGUA NA BOCA</p><h1>Navegue por categorias</h1><div className="market-rule"/><div className="market-category-list">
      {(data?.categories || []).map((c, i) => { const Icon = icons[i % icons.length]; return <button key={c} className={`market-category ${category === c ? "selected" : ""}`} onClick={() => setCategory(category === c ? "" : c)} aria-pressed={category === c}><span className="market-category-icon"><Icon size={24}/></span><span><strong>{c}</strong><small>Explore as lojas</small></span></button>; })}
      {!data && !error && <p>Carregando categorias…</p>}
    </div></section>
    {campaigns.length > 0 && <section className="market-promotions" aria-label="Promoções"><div className="market-promotion-track" style={{ transform: `translateX(calc(-${slide} * (min(68vw, 520px) + 1.5rem)))` }}>
      {campaigns.map(c => { const s = data?.stores.find(x => x.id === c.estabelecimento_id); return <Link key={c.id} className="market-promotion" to={s ? `/lojas/${s.slug}/cardapio?campanha=${c.id}` : "/#lojas"} style={c.url_imagem ? { backgroundImage: `linear-gradient(90deg,rgba(35,17,10,.58),rgba(35,17,10,.18)),url(${c.url_imagem})` } : undefined}><div className="promotion-copy"><span>✦ OFERTA ESPECIAL</span><h2>{c.titulo}</h2><p>{c.descricao || s?.nome}</p><u>Aproveitar agora →</u></div></Link>; })}
    </div><div className="market-dots">{campaigns.map((c, i) => <button key={c.id} aria-label={`Mostrar promoção ${i + 1}`} aria-current={slide === i} className={slide === i ? "active" : ""} onClick={() => setSlide(i)}/>)}</div></section>}
    {data?.stores.some(s => s.recomendada) && <section className="container-xl market-recommended"><div className="d-flex justify-content-between align-items-center"><h2>Restaurantes Recomendados</h2><a href="#lojas">Ver Tudo</a></div><div className="market-recommended-row">{data.stores.filter(s => s.recomendada).map(s => <Link to={`/lojas/${s.slug}`} className="recommended-card" key={s.id}><StorePhoto store={s}/><div><strong>{s.nome}</strong>{s.nota && <small>★ {s.nota} · {s.avaliacoes} avaliações</small>}<p>{s.descricao || "Conheça esta loja"}</p></div><span>Entrega {money(toCents(s.taxa_entrega))}</span></Link>)}</div></section>}
    <section id="lojas" className="container-xl market-stores"><div className="d-flex justify-content-between align-items-start gap-2"><div><h2>Lojas</h2><p>Conheça suas opções e encontre o lugar ideal para saborear sua próxima delícia!</p></div><button className={`market-favorites ${favoritesOnly ? "active" : ""}`} onClick={() => setFavoritesOnly(!favoritesOnly)}><Heart size={16}/> Favoritos</button></div>
      <div className="d-flex gap-2 mb-4"><button className="market-filter" onClick={() => setCategory("")}><SlidersHorizontal size={14}/> {category || "Filtros"}</button><label className="visually-hidden" htmlFor="sort-stores">Ordenar lojas</label><select id="sort-stores" className="market-sort" value={sort} onChange={e => setSort(e.target.value)}><option value="recommended">Ordenar por recomendação</option><option value="rating">Melhor avaliação</option><option value="name">Nome</option></select></div>
      {error && <div role="alert" className="alert alert-danger">{error} <button className="btn btn-link" onClick={() => void load()}>Tentar novamente</button></div>}
      {!data && !error && <p role="status">Carregando lojas…</p>}
      {data && stores.length === 0 && <p>Nenhuma loja encontrada.</p>}
      <div className="market-store-list">{stores.map(s => <article className="store-card" key={s.id}><Link to={`/lojas/${s.slug}`} className="store-photo"><StorePhoto store={s}/>{s.tempo_min != null && <span>{s.tempo_min}–{s.tempo_max || s.tempo_min} min · Entrega</span>}</Link><div className="store-info"><div className="d-flex justify-content-between gap-2"><div><h3>{s.nome} {s.recomendada ? <span title="Recomendada">✹</span> : null}</h3><p className="store-meta">{s.nota && <>★ {s.nota} ({s.avaliacoes} avaliações) · </>}{s.categories.join(" · ")}</p><p className="store-meta">Pedido mín. {money(toCents(s.pedido_minimo))}</p></div><button className="heart-button" aria-label={`${favorites.includes(s.slug) ? "Remover" : "Adicionar"} ${s.nome} dos favoritos`} aria-pressed={favorites.includes(s.slug)} onClick={() => void toggleFavorite(s.slug)}><Heart size={19} fill={favorites.includes(s.slug) ? "currentColor" : "none"}/></button></div><p className="store-description">{s.descricao || "Conheça o cardápio e faça seu pedido."}</p><div className="store-card-bottom">{s.recomendacao != null && <strong>✹ {s.recomendacao}% de clientes recomendam</strong>}<Link to={`/lojas/${s.slug}`} className="store-button">Loja <ArrowRight size={17}/></Link></div></div></article>)}</div>
    </section></main>
    <footer className="market-footer"><div className="container-xl"><div className="row g-4"><div className="col-md-5"><div className="market-footer-logo">♨<br/>Pastry<br/>Menu</div><p>Encontre lojas, conheça os cardápios e acompanhe seus pedidos.</p></div><div className="col-md-4"><h3>Lojas</h3><p>Escolha uma loja para ver suas informações de contato e entrega.</p></div><div className="col-md-3"><h3>Pagamento</h3><p>PIX · Cartão · Dinheiro<br/>Recebimento confirmado pela equipe</p></div></div><div className="market-footer-bottom">© {new Date().getFullYear()} Pastry Menu. Todos os direitos reservados.</div></div></footer>
  </div>;
}
function StorePhoto({ store }: { store: Store }) { return store.url_imagem ? <img src={store.url_imagem} alt={store.nome}/> : <div className="store-image-placeholder" role="img" aria-label={`Imagem de ${store.nome}`}><Utensils size={48}/></div>; }
