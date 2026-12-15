"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { SafeUser } from "@/lib/types";

interface AuthContextValue {
  user: SafeUser | null;
  loading: boolean;
  unreadNotifications: number;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  unreadNotifications: 0,
  refreshAuth: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await res.json();
      if (data.authenticated && data.user) {
        setUser(data.user);
        try {
          const nRes = await fetch("/api/notifications", { cache: "no-store" });
          if (nRes.ok) {
            const nData = await nRes.json();
            const unread = (nData.notifications || []).filter((n: any) => !n.isRead).length;
            setUnreadNotifications(unread);
          }
        } catch {
          // ignore
        }
      } else {
        setUser(null);
        setUnreadNotifications(0);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setUnreadNotifications(0);
  };

  return (
    <AuthContext.Provider value={{ user, loading, unreadNotifications, refreshAuth, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
