import { Link } from "react-router-dom";
import { ShoppingBag } from "lucide-react";
import { BrandLogo } from "../components/ui";
import { useStore } from "../state";
import "./storefront.css";

export function StoreHeader({ slug }: { slug: string }) {
  const { cart, user } = useStore();
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  return <header className="storefront-header"><div className="storefront-header-inner">
    <Link to="/" aria-label="Pastry Menu, início"><BrandLogo onRed /></Link>
    <nav aria-label="Navegação principal" className="storefront-nav">
      <Link to="/">Início</Link><Link to={`/lojas/${slug}/cardapio`}>Cardápio</Link><Link to={`/lojas/${slug}/pedidos`}>Meus pedidos</Link><Link to={`/lojas/${slug}/conta`}>Minha Área</Link>
    </nav>
    <div className="storefront-header-actions"><Link className="storefront-cart" to={`/lojas/${slug}/carrinho`} aria-label={`Carrinho, ${count} itens`}><ShoppingBag size={19}/><span>{count}</span></Link><Link className="storefront-login" to={`/lojas/${slug}/conta`}>{user ? "Minha conta" : "Entrar / Cadastrar"}</Link></div>
  </div></header>;
}

export function StoreFooter({ slug, telephone }: { slug: string; telephone?: string | null }) {
  return <footer className="storefront-footer"><div className="storefront-footer-inner"><div><BrandLogo onRed/><p>Tradição e paixão por sabores preparados a cada pedido.</p></div><div><h2>Contato</h2>{telephone ? <a href={`tel:${telephone.replace(/\D/g, "")}`}>{telephone}</a> : <p>Conheça o cardápio da loja.</p>}</div><div><h2>Sua visita</h2><Link to="/">Todas as lojas</Link><Link to={`/lojas/${slug}/pedidos`}>Meus pedidos</Link><Link to={`/lojas/${slug}/conta`}>Minha Área</Link></div></div><div className="storefront-footer-bottom">© {new Date().getFullYear()} Pastry Menu. Todos os direitos reservados.</div></footer>;
}
