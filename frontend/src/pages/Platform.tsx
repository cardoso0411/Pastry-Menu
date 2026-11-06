import { useEffect, useState } from "react";
import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import { Link } from "react-router-dom";
import { api, send } from "../api";

type PlatformStore = { id: string; nome: string; identificador_url: string; ativo: number; recomendada: number };
type Account = { platformAdmin: boolean; name: string };

export function PlatformPage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [clientId, setClientId] = useState("");
  const [stores, setStores] = useState<PlatformStore[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [message, setMessage] = useState("");

  const refresh = async () => {
    const a = await api<Account | null>("/global/auth/me");
    setAccount(a);
    if (a?.platformAdmin) setStores(await api("/global/platform/stores"));
  };
  useEffect(() => {
    void refresh().catch(e => setMessage(e.message));
    void api<{ googleClientId: string | null }>("/global/auth/config").then(x => setClientId(x.googleClientId || ""));
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const result = await api<{ slug: string }>("/global/platform/stores", send("POST", { name, slug, ownerEmail }));
      setMessage(`Loja ${result.slug} cadastrada.`);
      setName(""); setSlug(""); setOwnerEmail("");
      await refresh();
    } catch (e) { setMessage((e as Error).message); }
  }
  async function update(store: PlatformStore, field: "recommended" | "active") {
    try {
      await api(`/global/platform/stores/${store.id}`, send("PATCH", { [field]: field === "recommended" ? !store.recomendada : !store.ativo }));
      await refresh();
    } catch (e) { setMessage((e as Error).message); }
  }

  return <main className="container py-5">
    <Link to="/">← Pastry Menu</Link>
    <h1 className="mt-4">Administração da plataforma</h1>
    {message && <div role="status" className="alert alert-info">{message}</div>}
    {!account && clientId && <GoogleOAuthProvider clientId={clientId}><GoogleLogin onSuccess={async r => { try { await api("/global/auth/google", send("POST", { credential: r.credential })); await refresh(); } catch (e) { setMessage((e as Error).message); } }} onError={() => setMessage("Falha no login Google.")}/></GoogleOAuthProvider>}
    {account && !account.platformAdmin && <p>Acesso restrito ao administrador da plataforma.</p>}
    {account?.platformAdmin && <>
      <p>Olá, {account.name}.</p>
      <section className="card p-4 my-4"><h2 className="h4">Cadastrar loja</h2>
        <form className="d-grid gap-3" onSubmit={e => void create(e)}>
          <label>Nome<input required value={name} onChange={e => setName(e.target.value)}/></label>
          <label>Identificador da URL<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={e => setSlug(e.target.value.toLowerCase())}/></label>
          <label>E-mail Google do proprietário<input required type="email" value={ownerEmail} onChange={e => setOwnerEmail(e.target.value)}/></label>
          <button className="btn btn-danger">Criar loja</button>
        </form>
      </section>
      <h2 className="h4">Lojas cadastradas</h2>
      <ul className="list-group">{stores.map(s => <li className="list-group-item d-flex justify-content-between align-items-center gap-3" key={s.id}>
        <Link to={`/lojas/${s.identificador_url}`}>{s.nome}</Link>
        <span className="d-flex gap-2"><button className="btn btn-sm btn-outline-danger" onClick={() => void update(s, "recommended")}>{s.recomendada ? "Remover destaque" : "Destacar"}</button><button className="btn btn-sm btn-outline-secondary" onClick={() => void update(s, "active")}>{s.ativo ? "Desativar" : "Ativar"}</button></span>
      </li>)}</ul>
    </>}
  </main>;
}
