import { useEffect, useState } from "react";
import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import { Link } from "react-router-dom";
import { api, send } from "../api";
import { useStore } from "../state";
import { formatPhone, phoneDigits } from "../phone";
import {
  Button,
  ErrorBox,
  Loading,
  Panel,
  Title,
  buttonClass,
} from "../components/ui";
export function Login() {
  const { refreshUser, menu } = useStore(),
    [clientId, setClientId] = useState<string | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api<{ googleClientId: string | null }>("/global/auth/config")
      .then((d) => {
        setClientId(d.googleClientId);
        if (!d.googleClientId)
          setError(
            "O acesso com Google ainda não foi configurado pela administração.",
          );
      })
      .catch((e) => setError(e.message));
  }, []);
  return (
    <Panel>
      <h2 className="text-2xl">Sua conta na {menu?.store.nome || "Pastelaria Estrela"}</h2>
      <p className="my-4 text-sm leading-relaxed text-muted">
        Entre com Google para finalizar seu pedido e acompanhar sua retirada.
        Usamos seu nome e e-mail para identificar sua conta.
      </p>
      {error && <ErrorBox message={error} />}
      <div
        aria-busy={busy}
        className={busy ? "pointer-events-none opacity-50" : ""}
      >
        {clientId && (
          <GoogleOAuthProvider clientId={clientId}>
            <GoogleLogin
              locale="pt_BR"
              onSuccess={async (r) => {
                setBusy(true);
                setError("");
                try {
                  await api(
                    "/global/auth/google",
                    send("POST", { credential: r.credential }),
                  );
                  await refreshUser();
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
              onError={() =>
                setError("Não foi possível entrar com Google. Tente novamente.")
              }
            />
          </GoogleOAuthProvider>
        )}
      </div>
      {busy && (
        <p role="status" className="mt-4 text-sm">
          Entrando…
        </p>
      )}
    </Panel>
  );
}
export function AccountPage() {
  const { user, authLoading, authError, refreshUser, menu } = useStore(),
    [name, setName] = useState(""),
    [phone, setPhone] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || "");
    }
  }, [user]);
  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <Title eyebrow={`Bem-vindo à ${menu?.store.nome || "loja"}`}>Minha conta</Title>
      {authError && (
        <ErrorBox message={authError} retry={() => void refreshUser()} />
      )}{" "}
      {authLoading ? (
        <Loading />
      ) : !user ? (
        <Login />
      ) : (
        <>
          <Panel>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError("");
                setMessage("");
                try {
                  await api("/global/auth/profile", send("PATCH", { name, phone }));
                  await refreshUser();
                  setMessage("Perfil atualizado.");
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
              className="space-y-5"
            >
              <label className="block">
                Nome
                <input
                  className="mt-2"
                  required
                  minLength={2}
                  maxLength={160}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <p className="text-sm text-muted">{user.email} · Conta Google</p>
              <label className="block">
                Celular com DDD
                <input
                  className="mt-2"
                  inputMode="tel"
                  required
                  pattern="\([0-9]{2}\) [0-9]{5}-[0-9]{4}"
                  maxLength={15}
                  placeholder="(11) 99999-9999"
                  value={formatPhone(phone)}
                  onChange={(e) => setPhone(phoneDigits(e.target.value))}
                />
              </label>
              {error && <ErrorBox message={error} />}
              <p role="status" className="text-sm text-green-800">
                {message}
              </p>
              <Button disabled={busy}>Salvar perfil</Button>
              <button type="button" disabled={busy} onClick={async () => {
                if (!window.confirm("Tem certeza que deseja excluir sua conta?")) {
                  return;
                }
                try {
                  await api("/global/auth/delete", send("POST", {}));
                  await refreshUser();
                } catch (e) {
                  setError((e as Error).message);
                }
              }}>
                Excluir conta
              </button>
            </form>
          </Panel>
          <div className="mt-6 flex flex-wrap gap-4">
            <Link className={buttonClass} to="/pedidos">
              Meus pedidos
            </Link>
            {user.staffId && (
              <Link className={buttonClass} to="/admin">
                Abrir administração
              </Link>
            )}
            <button
              className="px-4 text-sm font-bold text-brand"
              onClick={async () => {
                try {
                  await api("/global/auth/logout", send("POST", {}));
                  await refreshUser();
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              Sair da conta
            </button>
          </div>
        </>
      )}
    </main>
  );
}
