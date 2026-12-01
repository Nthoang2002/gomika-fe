import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError, resetCsrf, type BusinessProfile, type Me } from "./api";

interface SessionState {
  me: Me | null;
  business: BusinessProfile | null;
  loading: boolean;
  refresh: () => Promise<void>;
  refreshBusiness: () => Promise<BusinessProfile | null>;
  logout: () => Promise<void>;
  can: (permission: string) => boolean;
}

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshBusiness = useCallback(async () => {
    try {
      const profile = await api.get<BusinessProfile>("/api/current-business");
      setBusiness(profile);
      return profile;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 409 || error.status === 401)) {
        setBusiness(null);
        return null;
      }
      throw error;
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const current = await api.get<Me>("/api/me");
      setMe(current);
      await refreshBusiness();
    } catch {
      setMe(null);
      setBusiness(null);
    } finally {
      setLoading(false);
    }
  }, [refreshBusiness]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await api.post("/api/auth/logout");
    } finally {
      resetCsrf();
      setMe(null);
      setBusiness(null);
    }
  }, []);

  const can = useCallback(
    (permission: string) =>
      !!business && (business.myRole === "OWNER" || business.myPermissions.includes(permission)),
    [business],
  );

  return (
    <SessionContext.Provider value={{ me, business, loading, refresh, refreshBusiness, logout, can }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("SessionProvider missing");
  return value;
}

export function errorMessage(error: unknown) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Đã xảy ra lỗi không mong đợi.";
}
