import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { api } from "./api";
import type { CartLine, Menu, User } from "./types";
type State = {
  menu: Menu | null;
  menuError: string;
  refreshMenu: () => Promise<void>;
  user: User | null;
  authLoading: boolean;
  authError: string;
  refreshUser: () => Promise<void>;
  cart: CartLine[];
  setCart: (lines: CartLine[]) => void;
  cartWarning: string;
};
const Context = createContext<State>(null!);
function readCart(): CartLine[] {
  try {
    const data = JSON.parse(localStorage.getItem(cartKey()) || "[]");
    return Array.isArray(data)
      ? data
          .filter(
            (l: any) =>
              typeof l.key === "string" &&
              typeof l.productId === "string" &&
              Array.isArray(l.extras) &&
              Array.isArray(l.extraNames) &&
              Number.isInteger(l.quantity) &&
              l.quantity > 0 &&
              l.quantity <= 99 &&
              Number.isSafeInteger(l.unit) &&
              l.unit >= 0,
          )
          .slice(0, 50)
      : [];
  } catch {
    return [];
  }
}
function cartKey() { return `pastry-cart:${window.location.pathname.match(/^\/lojas\/([a-z0-9-]+)/)?.[1] || "legacy"}`; }
export function Provider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState<Menu | null>(null),
    [menuError, setMenuError] = useState("");
  const [user, setUser] = useState<User | null>(null),
    [authLoading, setAuthLoading] = useState(true),
    [authError, setAuthError] = useState("");
  const [cart, updateCart] = useState<CartLine[]>(readCart),
    [cartWarning, setCartWarning] = useState("");
  const refreshMenu = useCallback(async () => {
    try {
      setMenu(await api<Menu>("/menu"));
      setMenuError("");
    } catch (e) {
      setMenuError((e as Error).message);
    }
  }, []);
  const refreshUser = useCallback(async () => {
    try {
      setUser(await api("/auth/me"));
      setAuthError("");
    } catch (e) {
      setUser(null);
      setAuthError((e as Error).message);
    } finally {
      setAuthLoading(false);
    }
  }, []);
  useEffect(() => {
    void refreshMenu();
    void refreshUser();
  }, [refreshMenu, refreshUser]);
  function setCart(lines: CartLine[]) {
    updateCart(lines);
    try {
      localStorage.setItem(cartKey(), JSON.stringify(lines));
      setCartWarning("");
    } catch {
      setCartWarning(
        "Não foi possível salvar o carrinho neste navegador. Ele será perdido ao sair.",
      );
    }
  }
  return (
    <Context.Provider
      value={{
        menu,
        menuError,
        refreshMenu,
        user,
        authLoading,
        authError,
        refreshUser,
        cart,
        setCart,
        cartWarning,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useStore = () => useContext(Context);
export function useResource<T>(path: string, poll = false) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let alive = true,
      pending = false;
    setData(null);
    setLoading(true);
    const load = async () => {
      if (pending) return;
      pending = true;
      try {
        const result = await api<T>(path);
        if (alive) {
          setData(result);
          setError("");
        }
      } catch (e) {
        if (alive) setError((e as Error).message);
      } finally {
        pending = false;
        if (alive) setLoading(false);
      }
    };
    void load();
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = poll ? window.setInterval(tick, 10000) : undefined;
    if (poll) document.addEventListener("visibilitychange", tick);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [path, poll, version]);
  return { data, error, loading, refresh };
}
