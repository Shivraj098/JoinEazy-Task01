import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "../../lib/api";
import type { AuthUser, Portal } from "./types";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string, portal: Portal) => Promise<void>;
  register: (portal: Portal, input: Record<string, string>) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get<{ user: AuthUser }>("/auth/me")
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        // Not signed in (or the server is unreachable): show the sign-in page.
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string, portal: Portal) => {
    const data = await api.post<{ user: AuthUser }>("/auth/login", { email, password, portal });
    setUser(data.user);
  }, []);

  const register = useCallback(async (portal: Portal, input: Record<string, string>) => {
    const path = portal === "STUDENT" ? "/auth/register" : "/auth/register/professor";
    const data = await api.post<{ user: AuthUser }>(path, input);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post<undefined>("/auth/logout");
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
