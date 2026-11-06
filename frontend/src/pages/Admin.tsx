import { useState, useEffect, type FormEvent } from "react";
import { Link, NavLink, Outlet, Navigate } from "react-router-dom";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Users,
  Settings,
  Tags,
  Layers,
  Plus,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";
import { api, send, money, toCents } from "../api";
import { useResource, useStore } from "../state";
import {
  Button,
  Empty,
  ErrorBox,
  Loading,
  Logo,
  Panel,
  Title,
} from "../components/ui";
export function AdminLayout() {
  const { user, authLoading } = useStore();
  if (authLoading) return <Loading />;
  if (!user?.staffId) return <Navigate to="/conta" replace />;
  const manager = ["proprietario", "gerente"].includes(user.role || "");
  const links: [string, string, LucideIcon][] = [
    ["", "Visão geral", LayoutDashboard],
    ["pedidos", "Pedidos", ShoppingBag],
  ];
  if (manager)
    links.push(
      ["produtos", "Produtos", Package],
      ["categorias", "Categorias", Tags],
      ["variantes", "Variantes", Layers],
      ["grupos", "Grupos de extras", Layers],
      ["adicionais", "Adicionais", Plus],
      ["clientes", "Clientes", Users],
      ["configuracoes", "Configurações", Settings],
      ["campanhas", "Campanhas", Tags],
    );
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[235px_1fr]">
      <aside className="bg-ink px-5 py-6 text-cream lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <Link to="/">
          <span className="block rounded-xl bg-cream p-3">
            <Logo />
          </span>
        </Link>
        <p className="mt-7 mb-3 text-[10px] font-bold uppercase tracking-[.2em] text-gold">
          Gestão da pastelaria
        </p>
        <nav className="flex gap-2 overflow-x-auto pb-3 lg:grid">
          {links.map(([path, label, Icon]) => (
            <NavLink
              end
              key={path}
              to={`/admin${path ? "/" + path : ""}`}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold ${isActive ? "bg-brand text-white" : "text-cream/70 hover:bg-white/5"}`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <Link
          to="/cardapio"
          className="mt-auto flex items-center gap-2 border-t border-white/15 pt-5 text-sm text-cream/70"
        >
          Ver cardápio <ArrowUpRight size={16} />
        </Link>
      </aside>
      <div className="min-w-0 p-5 md:p-9">
        <div className="mb-9 flex items-center justify-between gap-3 border-b border-line pb-5">
          <p className="text-xs text-muted">Pastry Menu / Administração</p>
          <Link to="/conta" className="text-right text-sm font-semibold">
            {user.name}
            <span className="block text-xs font-normal text-muted">
              {user.role}
            </span>
          </Link>
        </div>
        <Outlet />
      </div>
    </div>
  );
}
export function Dashboard() {
  const { data, error, loading, refresh } = useResource<{
    total: number;
    abertos: number;
    finalizados: number;
    recebido: string;
  }>("/admin/metrics", true);
  return (
    <>
      <Title eyebrow="Tudo em um só lugar">Visão geral</Title>
      {error && <ErrorBox message={error} retry={refresh} />}{" "}
      {loading ? (
        <Loading />
      ) : (
        data && (
          <>
            <Panel className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl">Sua operação, organizada.</h2>
                <p className="mt-2 text-sm text-muted">
                  Acompanhe a fila e prepare os próximos favoritos.
                </p>
              </div>
              <Link
                to="/admin/pedidos"
                className="text-sm font-bold text-brand"
              >
                Ver pedidos →
              </Link>
            </Panel>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["Pedidos recebidos", data.total],
                ["Em andamento", data.abertos],
                ["Finalizados", data.finalizados],
                ["Recebido presencialmente", money(toCents(data.recebido))],
              ].map(([label, value]) => (
                <Panel key={String(label)}>
                  <p className="text-sm text-muted">{label}</p>
                  <strong className="mt-4 block font-display text-3xl">
                    {value}
                  </strong>
                  <p className="mt-3 text-xs text-muted">Todo o período</p>
                </Panel>
              ))}
            </div>
          </>
        )
      )}
    </>
  );
}
type Field = {
  key: string;
  label: string;
  type?:
    "text" | "price" | "number" | "textarea" | "active" | "select" | "image";
  source?: string;
  nullable?: boolean;
  max?: number;
};
const configs: Record<
  string,
  {
    title: string;
    endpoint: string;
    fields: Field[];
    defaults: Record<string, any>;
  }
> = {
  produtos: {
    title: "Produtos",
    endpoint: "products",
    fields: [
      { key: "nome", label: "Nome", max: 160 },
      { key: "descricao", label: "Descrição", type: "textarea", max: 10000 },
      {
        key: "categoria_id",
        label: "Categoria",
        type: "select",
        source: "categories",
        nullable: true,
      },
      { key: "preco_base", label: "Preço base (R$)", type: "price" },
      { key: "url_imagem", label: "Imagem", type: "image", nullable: true },
      { key: "ordem_exibicao", label: "Ordem de exibição", type: "number" },
      { key: "disponivel", label: "Disponível", type: "active" },
    ],
    defaults: {
      nome: "",
      descricao: "",
      categoria_id: null,
      preco_base: "0.00",
      url_imagem: null,
      ordem_exibicao: 0,
      disponivel: 1,
    },
  },
  categorias: {
    title: "Categorias",
    endpoint: "categories",
    fields: [
      { key: "nome", label: "Nome", max: 100 },
      { key: "descricao", label: "Descrição", type: "textarea", max: 500 },
      { key: "ordem_exibicao", label: "Ordem de exibição", type: "number" },
      { key: "ativo", label: "Ativa", type: "active" },
    ],
    defaults: { nome: "", descricao: "", ordem_exibicao: 0, ativo: 1 },
  },
  variantes: {
    title: "Variantes",
    endpoint: "variants",
    fields: [
      {
        key: "produto_id",
        label: "Produto",
        type: "select",
        source: "products",
      },
      { key: "nome", label: "Nome", max: 100 },
      {
        key: "preco_variante",
        label: "Preço (vazio usa preço base)",
        type: "price",
        nullable: true,
      },
      { key: "ordem_exibicao", label: "Ordem de exibição", type: "number" },
      { key: "ativo", label: "Ativa", type: "active" },
    ],
    defaults: {
      produto_id: "",
      nome: "",
      preco_variante: null,
      ordem_exibicao: 0,
      ativo: 1,
    },
  },
  grupos: {
    title: "Grupos de adicionais",
    endpoint: "groups",
    fields: [
      { key: "nome", label: "Nome", max: 100 },
      {
        key: "minimo_selecoes",
        label: "Mínimo de seleções",
        type: "number",
        max: 255,
      },
      {
        key: "maximo_selecoes",
        label: "Máximo de seleções",
        type: "number",
        max: 255,
      },
      { key: "ativo", label: "Ativo", type: "active" },
    ],
    defaults: { nome: "", minimo_selecoes: 0, maximo_selecoes: 1, ativo: 1 },
  },
  adicionais: {
    title: "Adicionais",
    endpoint: "extras",
    fields: [
      {
        key: "grupo_adicional_id",
        label: "Grupo",
        type: "select",
        source: "groups",
      },
      { key: "nome", label: "Nome", max: 100 },
      { key: "acrescimo_preco", label: "Acréscimo (R$)", type: "price" },
      { key: "ordem_exibicao", label: "Ordem de exibição", type: "number" },
      { key: "ativo", label: "Ativo", type: "active" },
    ],
    defaults: {
      grupo_adicional_id: "",
      nome: "",
      acrescimo_preco: "0.00",
      ordem_exibicao: 0,
      ativo: 1,
    },
  },
};
export function ManagerOnly({ children }: { children: React.ReactNode }) {
  const { user } = useStore();
  return ["proprietario", "gerente"].includes(user?.role || "") ? (
    <>{children}</>
  ) : (
    <ErrorBox message="Esta área é restrita à gerência." />
  );
}
export function CatalogAdmin({ section }: { section: string }) {
  const config = configs[section],
    { data, error, loading, refresh } = useResource<any[]>(
      `/admin/${config.endpoint}`,
    ),
    { refreshMenu } = useStore();
  const [editing, setEditing] = useState<Record<string, any> | null>(null),
    [options, setOptions] = useState<Record<string, any[]>>({}),
    [groups, setGroups] = useState<string[]>([]),
    [query, setQuery] = useState(""),
    [actionError, setActionError] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    let alive = true;
    const sources = [
      ...new Set(
        config.fields.map((f) => f.source).filter(Boolean) as string[],
      ),
    ];
    if (section === "produtos") sources.push("groups");
    Promise.all(
      sources.map(async (s) => [s, await api(`/admin/${s}`)] as const),
    )
      .then((pairs) => {
        if (alive) setOptions(Object.fromEntries(pairs));
      })
      .catch((e) => {
        if (alive) setActionError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [config, section]);
  function set(key: string, value: unknown) {
    setEditing((e) => ({ ...e, [key]: value }));
  }
  async function edit(row: any) {
    setActionError("");
    setMessage("");
    setGroups([]);
    if (section === "produtos" && row.id) {
      setBusy(true);
      try {
        const links = await api<any[]>("/admin/product-groups");
        setGroups(
          links
            .filter((l) => l.produto_id === row.id)
            .map((l) => l.grupo_adicional_id),
        );
      } catch (e) {
        setActionError((e as Error).message);
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    setEditing({ ...row });
  }
  async function save() {
    if (!editing) return;
    setBusy(true);
    setActionError("");
    try {
      const payload = Object.fromEntries(
        config.fields.map((f) => [f.key, editing[f.key]]),
      );
      const result = await api(
        `/admin/${config.endpoint}${editing.id ? "/" + editing.id : ""}`,
        send(editing.id ? "PUT" : "POST", payload),
      );
      if (section === "produtos") {
        setEditing({ ...editing, id: result.id });
        await api(
          `/admin/products/${result.id}/groups`,
          send("PUT", { groups }),
        );
      }
      setEditing(null);
      setMessage("Registro salvo.");
      refresh();
      await refreshMenu();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <ManagerOnly>
      <Title eyebrow="Cardápio e personalização">{config.title}</Title>
      <div className="mb-6 flex flex-wrap gap-4">
        <input
          aria-label={`Pesquisar ${config.title}`}
          className="max-w-sm"
          placeholder="Pesquisar pelo nome…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button disabled={busy} onClick={() => void edit(config.defaults)}>
          <Plus size={18} />
          Novo registro
        </Button>
      </div>
      {error && <ErrorBox message={error} retry={refresh} />}{" "}
      {actionError && <ErrorBox message={actionError} />}
      <p role="status" className="mb-4 text-sm text-green-800">
        {message}
      </p>
      {editing && (
        <Panel className="mb-7">
          <div className="mb-5 flex justify-between">
            <h2 className="text-2xl">
              {editing.id ? "Editar" : "Novo"} registro
            </h2>
            <button
              disabled={busy}
              className="text-sm text-brand"
              onClick={() => setEditing(null)}
            >
              Fechar
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
            className="grid gap-5 md:grid-cols-2"
          >
            {config.fields.map((f) => (
              <label
                key={f.key}
                className={
                  ["textarea", "image"].includes(f.type || "")
                    ? "md:col-span-2"
                    : ""
                }
              >
                {f.label}
                <div className="mt-2">
                  {f.type === "active" ? (
                    <select
                      value={editing[f.key]}
                      onChange={(e) => set(f.key, Number(e.target.value))}
                    >
                      <option value={1}>Sim</option>
                      <option value={0}>Não</option>
                    </select>
                  ) : f.type === "select" ? (
                    <select
                      required={!f.nullable}
                      value={editing[f.key] || ""}
                      onChange={(e) => set(f.key, e.target.value || null)}
                    >
                      <option value="">
                        {f.nullable ? "Sem categoria" : "Selecione…"}
                      </option>
                      {options[f.source!]?.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.nome}
                        </option>
                      ))}
                    </select>
                  ) : f.type === "textarea" ? (
                    <textarea
                      rows={3}
                      value={editing[f.key] || ""}
                      maxLength={f.max}
                      onChange={(e) => set(f.key, e.target.value)}
                    />
                  ) : f.type === "image" ? (
                    <>
                      <input
                        placeholder="URL HTTPS ou envie uma imagem"
                        value={editing[f.key] || ""}
                        onChange={(e) => set(f.key, e.target.value || null)}
                      />
                      <input
                        aria-label="Enviar imagem do produto"
                        className="mt-3"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={busy}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setBusy(true);
                          setActionError("");
                          try {
                            const form = new FormData();
                            form.append("image", file);
                            const result = await api("/admin/upload", {
                              method: "POST",
                              body: form,
                            });
                            set("url_imagem", result.url);
                          } catch (e) {
                            setActionError((e as Error).message);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      />
                      <p className="mt-2 text-xs text-muted">
                        JPG, PNG ou WebP, até 5 MB.
                      </p>
                      {editing.url_imagem && (
                        <img
                          alt="Prévia do produto"
                          src={editing.url_imagem}
                          className="mt-3 size-24 rounded-xl object-cover"
                        />
                      )}
                    </>
                  ) : (
                    <input
                      required={!f.nullable}
                      maxLength={f.type === "price" ? 11 : f.max}
                      type={f.type === "number" ? "number" : "text"}
                      inputMode={f.type === "price" ? "decimal" : undefined}
                      pattern={
                        f.type === "price"
                          ? "[0-9]{1,8}(\\.[0-9]{1,2})?"
                          : undefined
                      }
                      min={f.type === "number" ? 0 : undefined}
                      max={f.type === "number" ? f.max || 65535 : undefined}
                      value={editing[f.key] ?? ""}
                      onChange={(e) =>
                        set(
                          f.key,
                          f.type === "number"
                            ? Number(e.target.value)
                            : f.type === "price"
                              ? e.target.value.replace(",", ".") ||
                                (f.nullable ? null : "")
                              : e.target.value,
                        )
                      }
                    />
                  )}
                </div>
              </label>
            ))}
            {section === "produtos" && (
              <fieldset className="md:col-span-2">
                <legend className="mb-3 text-sm font-bold">
                  Grupos de adicionais deste produto
                </legend>
                <div className="flex flex-wrap gap-4">
                  {options.groups?.map((g) => (
                    <label key={g.id}>
                      <input
                        className="mr-2"
                        type="checkbox"
                        checked={groups.includes(g.id)}
                        onChange={() =>
                          setGroups(
                            groups.includes(g.id)
                              ? groups.filter((x) => x !== g.id)
                              : [...groups, g.id],
                          )
                        }
                      />
                      {g.nome}
                    </label>
                  ))}
                </div>
                {!options.groups?.length && (
                  <p className="text-sm text-muted">
                    Cadastre grupos para vinculá-los ao produto.
                  </p>
                )}
              </fieldset>
            )}
            <div className="flex gap-3 md:col-span-2">
              <Button disabled={busy}>
                {busy ? "Salvando…" : "Salvar registro"}
              </Button>
              <button
                disabled={busy}
                type="button"
                className="px-4 text-sm font-bold"
                onClick={() => setEditing(null)}
              >
                Cancelar
              </button>
            </div>
          </form>
        </Panel>
      )}
      {loading ? (
        <Loading />
      ) : !data?.length ? (
        <Empty>Nenhum registro cadastrado.</Empty>
      ) : (
        <Panel>
          <div className="divide-y divide-line">
            {data
              .filter((r) => r.nome.toLowerCase().includes(query.toLowerCase()))
              .map((row) => (
                <article
                  key={row.id}
                  className="flex flex-wrap items-center gap-4 py-4"
                >
                  <div className="flex-1">
                    <strong>{row.nome}</strong>
                    <p className="mt-1 text-xs text-muted">
                      {row.preco_base !== undefined
                        ? money(toCents(row.preco_base))
                        : row.acrescimo_preco !== undefined
                          ? money(toCents(row.acrescimo_preco))
                          : row.preco_variante
                            ? money(toCents(row.preco_variante))
                            : ""}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs ${(row.ativo ?? row.disponivel) ? "bg-green-100 text-green-900" : "bg-ink/10 text-muted"}`}
                  >
                    {(row.ativo ?? row.disponivel) ? "Ativo" : "Indisponível"}
                  </span>
                  <button
                    disabled={busy}
                    className="text-sm font-bold text-brand"
                    onClick={() => void edit(row)}
                  >
                    Editar
                  </button>
                  <button
                    disabled={busy}
                    className="text-sm text-muted"
                    onClick={async () => {
                      if (
                        !window.confirm(
                          `Excluir ${row.nome}? Registros com vínculos serão preservados.`,
                        )
                      )
                        return;
                      setBusy(true);
                      setActionError("");
                      try {
                        await api(`/admin/${config.endpoint}/${row.id}`, {
                          method: "DELETE",
                        });
                        refresh();
                        await refreshMenu();
                      } catch (e) {
                        setActionError((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Excluir
                  </button>
                </article>
              ))}
          </div>
        </Panel>
      )}
    </ManagerOnly>
  );
}
export function Customers() {
  const { data, error, loading, refresh } =
      useResource<any[]>("/admin/customers"),
    [q, setQ] = useState("");
  return (
    <ManagerOnly>
      <Title eyebrow="Relacionamento">Clientes</Title>
      <input
        aria-label="Pesquisar clientes"
        className="mb-5 max-w-sm"
        placeholder="Nome, e-mail ou celular"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {error && <ErrorBox message={error} retry={refresh} />}{" "}
      {loading ? (
        <Loading />
      ) : !data?.length ? (
        <Empty>Nenhum cliente cadastrado.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data
            .filter((c) =>
              `${c.nome} ${c.email} ${c.celular}`
                .toLowerCase()
                .includes(q.toLowerCase()),
            )
            .map((c) => (
              <Panel key={c.id}>
                <h2 className="text-xl">{c.nome}</h2>
                <p className="mt-3 break-all text-sm text-muted">{c.email}</p>
                <p className="text-sm text-muted">
                  {c.celular || "Celular não informado"}
                </p>
                <p className="mt-3 text-sm font-bold text-brand">
                  {c.pedidos} pedido(s)
                </p>
              </Panel>
            ))}
        </div>
      )}
    </ManagerOnly>
  );
}
export function SettingsPage() {
  const { data, error, refresh } = useResource<{
      nome: string;
      telefone: string | null;
      descricao: string | null;
      url_imagem: string | null;
      tempo_min: number | null;
      tempo_max: number | null;
      taxa_entrega: string;
      pedido_minimo: string;
      frete_gratis_acima: string | null;
    }>("/admin/store"),
    { refreshMenu } = useStore(),
    [nome, setNome] = useState(""),
    [telefone, setTelefone] = useState(""),
    [descricao, setDescricao] = useState(""),
    [imagem, setImagem] = useState(""),
    [tempoMin, setTempoMin] = useState(""),
    [tempoMax, setTempoMax] = useState(""),
    [taxa, setTaxa] = useState("0"),
    [minimo, setMinimo] = useState("0"),
    [gratis, setGratis] = useState(""),
    [message, setMessage] = useState(""),
    [failure, setFailure] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data) {
      setNome(data.nome);
      setTelefone(data.telefone || "");
      setDescricao(data.descricao || ""); setImagem(data.url_imagem || ""); setTempoMin(String(data.tempo_min ?? "")); setTempoMax(String(data.tempo_max ?? "")); setTaxa(data.taxa_entrega || "0"); setMinimo(data.pedido_minimo || "0"); setGratis(data.frete_gratis_acima || "");
    }
  }, [data]);
  return (
    <ManagerOnly>
      <Title eyebrow="Sua loja">Configurações</Title>
      {error && <ErrorBox message={error} retry={refresh} />}
      <Panel className="max-w-xl">
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setFailure("");
            setMessage("");
            try {
              await api(
                "/admin/store",
                send("PATCH", { nome, telefone: telefone || null, descricao, url_imagem: imagem || null, tempo_min: tempoMin ? Number(tempoMin) : null, tempo_max: tempoMax ? Number(tempoMax) : null, taxa_entrega: Number(taxa), pedido_minimo: Number(minimo), frete_gratis_acima: gratis ? Number(gratis) : null }),
              );
              await refreshMenu();
              setMessage("Informações atualizadas.");
            } catch (e) {
              setFailure((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block">
            Nome
            <input
              className="mt-2"
              required
              maxLength={160}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </label>
          <label className="block">Descrição<textarea maxLength={1000} value={descricao} onChange={e => setDescricao(e.target.value)} /></label>
          <label className="block">URL da foto da loja<input value={imagem} onChange={e => setImagem(e.target.value)} /></label>
          <label className="block">Enviar foto<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e => { const file = e.target.files?.[0]; if (!file) return; const form = new FormData(); form.append("image", file); try { const result = await api<{ url: string }>("/admin/upload", { method: "POST", body: form }); setImagem(result.url); } catch (e) { setFailure((e as Error).message); } }} /></label>
          <div className="grid grid-cols-2 gap-3"><label>Tempo mínimo (min)<input type="number" min="0" value={tempoMin} onChange={e => setTempoMin(e.target.value)}/></label><label>Tempo máximo (min)<input type="number" min="0" value={tempoMax} onChange={e => setTempoMax(e.target.value)}/></label></div>
          <div className="grid grid-cols-2 gap-3"><label>Taxa de entrega (R$)<input type="number" min="0" step="0.01" value={taxa} onChange={e => setTaxa(e.target.value)}/></label><label>Pedido mínimo para entrega (R$)<input type="number" min="0" step="0.01" value={minimo} onChange={e => setMinimo(e.target.value)}/></label></div>
          <label>Entrega grátis a partir de (R$)<input type="number" min="0" step="0.01" value={gratis} onChange={e => setGratis(e.target.value)}/></label>
          <label className="block">
            Telefone
            <input
              className="mt-2"
              maxLength={30}
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
            />
          </label>
          {failure && <ErrorBox message={failure} />}
          <p role="status" className="text-sm text-green-800">
            {message}
          </p>
          <Button disabled={busy || !data}>Salvar informações</Button>
        </form>
      </Panel>
    </ManagerOnly>
  );
}
type CampaignForm = { title: string; description: string; image: string; type: "percentual" | "valor" | "frete_gratis"; value: string; minimum: string; start: string; end: string; active: boolean };
const blankCampaign: CampaignForm = { title: "", description: "", image: "", type: "percentual", value: "0", minimum: "0", start: "", end: "", active: true };
export function CampaignAdmin() {
  const { data, error, refresh } = useResource<(CampaignForm & { id: string; titulo: string; descricao: string | null; url_imagem: string | null; tipo: CampaignForm["type"]; valor: string; pedido_minimo: string; inicio: string; fim: string; ativo: number })[]>("/admin/campaigns");
  const [form, setForm] = useState<CampaignForm>(blankCampaign), [editing, setEditing] = useState<string | null>(null), [failure, setFailure] = useState("");
  const field = <K extends keyof CampaignForm>(key: K, value: CampaignForm[K]) => setForm(v => ({ ...v, [key]: value }));
  async function save(e: FormEvent) { e.preventDefault(); setFailure(""); try { await api(`/admin/campaigns${editing ? `/${editing}` : ""}`, send(editing ? "PUT" : "POST", { title: form.title, description: form.description || null, image: form.image || null, type: form.type, value: Number(form.value), minimum: Number(form.minimum), start: new Date(form.start).toISOString(), end: new Date(form.end).toISOString(), active: form.active })); setForm(blankCampaign); setEditing(null); refresh(); } catch (e) { setFailure((e as Error).message); } }
  return <ManagerOnly><Title eyebrow="Vitrine">Campanhas</Title><Panel><h2 className="text-2xl">{editing ? "Editar campanha" : "Nova campanha"}</h2><form onSubmit={e => void save(e)} className="space-y-3"><label>Título<input required maxLength={160} value={form.title} onChange={e => field("title", e.target.value)}/></label><label>Descrição<textarea maxLength={500} value={form.description} onChange={e => field("description", e.target.value)}/></label><label>URL da imagem<input value={form.image} onChange={e => field("image", e.target.value)}/></label><label>Tipo<select value={form.type} onChange={e => field("type", e.target.value as CampaignForm["type"])}><option value="percentual">Desconto percentual</option><option value="valor">Desconto em reais</option><option value="frete_gratis">Entrega grátis</option></select></label><label>Valor<input type="number" min="0" max={form.type === "percentual" ? 100 : undefined} step="0.01" value={form.value} onChange={e => field("value", e.target.value)}/></label><label>Pedido mínimo (R$)<input type="number" min="0" step="0.01" value={form.minimum} onChange={e => field("minimum", e.target.value)}/></label><div className="grid grid-cols-2 gap-3"><label>Início<input type="datetime-local" required value={form.start} onChange={e => field("start", e.target.value)}/></label><label>Fim<input type="datetime-local" required value={form.end} onChange={e => field("end", e.target.value)}/></label></div><label><input type="checkbox" checked={form.active} onChange={e => field("active", e.target.checked)}/> Ativa</label>{failure && <ErrorBox message={failure}/>}<Button>{editing ? "Salvar campanha" : "Criar campanha"}</Button></form></Panel>{error && <ErrorBox message={error} retry={refresh}/>}<div className="mt-6 grid gap-3">{data?.map(c => <Panel key={c.id}><h3>{c.titulo}</h3><p>{c.descricao}</p><p>{c.tipo} · {c.valor} · {c.ativo ? "Ativa" : "Inativa"}</p><button className="text-brand" onClick={() => { setEditing(c.id); setForm({ title: c.titulo, description: c.descricao || "", image: c.url_imagem || "", type: c.tipo, value: c.valor, minimum: c.pedido_minimo, start: new Date(c.inicio).toISOString().slice(0,16), end: new Date(c.fim).toISOString().slice(0,16), active: !!c.ativo }); }}>Editar</button></Panel>)}</div></ManagerOnly>;
}
