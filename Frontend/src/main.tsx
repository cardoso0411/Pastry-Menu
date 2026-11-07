import React from "react";
import ReactDOM from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  Outlet,
  useLocation,
  useSearchParams,
  useNavigate,
  useParams,
  Navigate,
} from "react-router-dom";
import { ShoppingBag, UserRound } from "lucide-react";
import { Provider, useStore } from "./state";
import { Logo, Empty, buttonClass } from "./components/ui";
import { ProductPage } from "./pages/Menu";
import { CatalogPage } from "./pages/Catalog";
import { StorefrontPage } from "./pages/Storefront";
import { HomePage } from "./pages/Home";
import { PlatformPage } from "./pages/Platform";
import { CartPage } from "./pages/Cart";
import { AccountPage } from "./pages/Account";
import { OrderList, OrderDetail } from "./pages/Orders";
import {
  AdminLayout,
  Dashboard,
  CatalogAdmin,
  Customers,
  SettingsPage,
  CampaignAdmin,
} from "./pages/Admin";
import "bootstrap/dist/css/bootstrap.min.css";
import "./index.css";
import { formatPhone, phoneDigits } from "./phone";
import { api } from "./api";
function ScrollTop() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
function StoreLayout() {
  const { cart, menu } = useStore();
  const { slug } = useParams();
  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-0 focus:left-0 focus:z-50 focus:bg-gold focus:p-4"
      >
        Pular para conteúdo
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-cream/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <Link to="/" aria-label="Pastry Menu, início">
            <Logo />
          </Link>
          <nav className="order-3 flex w-full justify-center gap-6 text-sm font-semibold sm:order-0 sm:w-auto">
            {[
              ["/", "Início"],
              [`/lojas/${slug}/cardapio`, "Cardápio"],
              [`/lojas/${slug}/pedidos`, "Meus pedidos"],
            ].map(([to, label]) => (
              <NavLink
                end
                to={to}
                key={to}
                className={({ isActive }) =>
                  isActive ? "text-brand" : "text-muted hover:text-brand"
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Link
              aria-label="Minha conta"
              to={`/lojas/${slug}/conta`}
              className="rounded-full border border-line p-3"
            >
              <UserRound size={18} />
            </Link>
            <Link
              to={`/lojas/${slug}/carrinho`}
              className="flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-white"
            >
              <ShoppingBag size={18} />
              <span className="hidden text-xs font-bold md:inline">
                Meu pedido
              </span>
              <b className="grid size-5 place-items-center rounded-full bg-gold text-xs text-ink">
                {cart.reduce((s, l) => s + l.quantity, 0)}
              </b>
            </Link>
          </div>
        </div>
      </header>
      <div id="main-content" className="min-h-[65vh]">
        <Outlet />
      </div>
      <footer className="mt-12 border-t border-line bg-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-10">
          <Logo />
          <p className="text-sm text-muted">
            Feito com carinho. Retire na{" "}
            {menu?.store.nome || "Pastelaria Estrela"}.
            {menu?.store.telefone && (
              <span className="mt-2 block">Contato: {menu.store.telefone}</span>
            )}
          </p>
          <Link to={`/lojas/${slug}/admin`} className="text-xs font-bold text-brand">
            Área da equipe →
          </Link>
        </div>
      </footer>
    </>
  );
}
function StoreProvider() {
  const { slug } = useParams();
  React.useEffect(() => { if (slug) localStorage.setItem("pastry-last-store", slug); }, [slug]);
  return <Provider key={slug}><Outlet /></Provider>;
}
function LegacyRedirect() {
  const location = useLocation();
  const [slug, setSlug] = React.useState(localStorage.getItem("pastry-last-store"));
  React.useEffect(() => { if (!slug) void api<{ slug: string | null }>("/default-store").then(d => setSlug(d.slug || "")).catch(() => setSlug("")); }, [slug]);
  if (slug === null) return <p>Carregando loja…</p>;
  return <Navigate to={slug ? `/lojas/${slug}${location.pathname}${location.search}` : "/"} replace />;
}
function OrderWrapper({ detail = false }: { detail?: boolean }) {
  const { user, authLoading } = useStore();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const guestPhone = params.get("phone") || "";
  const [phone, setPhone] = React.useState(guestPhone);
  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      {authLoading ? (
        <p>Carregando…</p>
      ) : guestPhone ? (
        /^\d{11}$/.test(guestPhone) ? detail ? <OrderDetail guestPhone={guestPhone} /> : <OrderList guestPhone={guestPhone} /> : <Empty>Celular inválido.</Empty>
      ) : !user ? (
        <Empty>
          <p>Consulte seus pedidos feitos por celular ou entre com Google.</p>
          <form className="mt-5 space-y-3" onSubmit={(e) => { e.preventDefault(); navigate(`/pedidos?phone=${phone}`); }}>
            <label className="block">Celular com DDD
              <input className="mt-2" inputMode="tel" pattern="\([0-9]{2}\) [0-9]{5}-[0-9]{4}" maxLength={15} placeholder="(11) 99999-9999" required value={formatPhone(phone)} onChange={(e) => setPhone(phoneDigits(e.target.value))} />
            </label>
            <p className="text-sm text-muted">Qualquer pessoa que saiba este número poderá consultar os pedidos feitos por celular.</p>
            <button className={buttonClass}>Consultar pedidos</button>
          </form>
          <Link className={`${buttonClass} mt-5`} to="/conta">
            Entrar com Google
          </Link>
        </Empty>
      ) : detail ? (
        <OrderDetail />
      ) : (
        <OrderList />
      )}
    </main>
  );
}
function App() {
  return (
      <BrowserRouter>
        <ScrollTop />
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="plataforma" element={<PlatformPage />} />
          <Route path="lojas/:slug" element={<StoreProvider />}>
          <Route index element={<StorefrontPage />} />
          <Route path="cardapio" element={<CatalogPage />} />
          <Route element={<StoreLayout />}>
            <Route path="produto/:id" element={<ProductPage />} />
            <Route path="carrinho" element={<CartPage />} />
            <Route path="conta" element={<AccountPage />} />
            <Route path="pedidos" element={<OrderWrapper />} />
            <Route path="pedidos/:id" element={<OrderWrapper detail />} />
            <Route
              path="*"
              element={
                <Empty>
                  <p>Página não encontrada.</p>
                  <Link to="/" className="text-brand">
                    Voltar ao início
                  </Link>
                </Empty>
              }
            />
          </Route>
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="pedidos" element={<OrderList admin />} />
            <Route path="pedidos/:id" element={<OrderDetail admin />} />
            {[
              "produtos",
              "categorias",
              "variantes",
              "grupos",
              "adicionais",
            ].map((section) => (
              <Route
                key={section}
                path={section}
                element={<CatalogAdmin key={section} section={section} />}
              />
            ))}
            <Route path="clientes" element={<Customers />} />
            <Route path="configuracoes" element={<SettingsPage />} />
            <Route path="campanhas" element={<CampaignAdmin />} />
          </Route>
          </Route>
          <Route path="cardapio" element={<LegacyRedirect />} />
          <Route path="produto/:id" element={<LegacyRedirect />} />
          <Route path="carrinho" element={<LegacyRedirect />} />
          <Route path="conta" element={<LegacyRedirect />} />
          <Route path="pedidos/*" element={<LegacyRedirect />} />
          <Route path="admin/*" element={<LegacyRedirect />} />
        </Routes>
      </BrowserRouter>
  );
}
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
