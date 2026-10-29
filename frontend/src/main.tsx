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
} from "react-router-dom";
import { ShoppingBag, UserRound } from "lucide-react";
import { Provider, useStore } from "./state";
import { Logo, Empty, buttonClass } from "./components/ui";
import { MenuPage, ProductPage } from "./pages/Menu";
import { CartPage } from "./pages/Cart";
import { AccountPage } from "./pages/Account";
import { OrderList, OrderDetail } from "./pages/Orders";
import {
  AdminLayout,
  Dashboard,
  CatalogAdmin,
  Customers,
  SettingsPage,
} from "./pages/Admin";
import "./index.css";
function ScrollTop() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
function StoreLayout() {
  const { cart, menu } = useStore();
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
          <Link to="/" aria-label="Pastelaria Estrela, início">
            <Logo />
          </Link>
          <nav className="order-3 flex w-full justify-center gap-6 text-sm font-semibold sm:order-0 sm:w-auto">
            {[
              ["/", "Início"],
              ["/cardapio", "Cardápio"],
              ["/pedidos", "Meus pedidos"],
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
              to="/conta"
              className="rounded-full border border-line p-3"
            >
              <UserRound size={18} />
            </Link>
            <Link
              to="/carrinho"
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
          <Link to="/admin" className="text-xs font-bold text-brand">
            Área da equipe →
          </Link>
        </div>
      </footer>
    </>
  );
}
function OrderWrapper({ detail = false }: { detail?: boolean }) {
  const { user, authLoading } = useStore();
  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      {authLoading ? (
        <p>Carregando…</p>
      ) : !user ? (
        <Empty>
          <p>Entre para acompanhar seus pedidos.</p>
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
    <Provider>
      <BrowserRouter>
        <ScrollTop />
        <Routes>
          <Route element={<StoreLayout />}>
            <Route index element={<MenuPage home />} />
            <Route path="cardapio" element={<MenuPage />} />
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
          </Route>
        </Routes>
      </BrowserRouter>
    </Provider>
  );
}
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
