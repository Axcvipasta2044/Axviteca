'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { SmartDB } from '@/lib/supabase';
import { isCapacitorNative, type SmartProfile } from '@/lib/pdf-utils';

export type ThemeMode = 'light' | 'dark';

interface ToastItem {
  id: number;
  message: string;
}

interface AppContextValue {
  session: Session | null;
  user: User | null;
  profile: SmartProfile | null;
  loadingAuth: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  favoriteIds: Set<string>;
  likeIds: Set<string>;
  theme: ThemeMode;
  toggleTheme: () => void;
  showToast: (message: string, duration?: number) => void;
  refreshUserState: () => Promise<void>;
  refreshUserReactions: () => Promise<void>;
  toggleFavoriteLocal: (docId: string) => Promise<boolean>;
  toggleLikeLocal: (docId: string) => Promise<{ liked: boolean; count: number }>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<SmartProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [likeIds, setLikeIds] = useState<Set<string>>(new Set());
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);

  const showToast = useCallback((message: string, duration = 2800) => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const applyTheme = useCallback((next: ThemeMode) => {
    setTheme(next);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = next;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', next === 'dark' ? '#111827' : '#2563eb');
    }
    try {
      localStorage.setItem('smart-aula-theme', next);
    } catch {
      // ignore storage errors
    }
    if (isCapacitorNative()) {
      import('@capacitor/status-bar')
        .then(({ StatusBar, Style }) => {
          StatusBar.setStyle({ style: next === 'dark' ? Style.Dark : Style.Light }).catch(() => {});
          StatusBar.setBackgroundColor({ color: next === 'dark' ? '#111827' : '#2563eb' }).catch(() => {});
        })
        .catch(() => {});
    }
  }, []);

  const toggleTheme = useCallback(() => {
    applyTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, applyTheme]);

  // Initialize theme + Capacitor mobile integrations
  useEffect(() => {
    let saved: ThemeMode = 'light';
    try {
      saved = localStorage.getItem('smart-aula-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      saved = 'light';
    }
    applyTheme(saved);

    if (isCapacitorNative()) {
      document.documentElement.classList.add('is-capacitor');
      // Hide splash screen smoothly
      import('@capacitor/splash-screen')
        .then(({ SplashScreen }) => SplashScreen.hide().catch(() => {}))
        .catch(() => {});

      // Handle Android hardware back button
      let removeBackListener: (() => void) | undefined;
      import('@capacitor/app')
        .then(({ App }) => {
          App.addListener('backButton', ({ canGoBack }) => {
            if (canGoBack || window.history.length > 1) {
              window.history.back();
            } else {
              App.exitApp();
            }
          }).then((handle) => {
            removeBackListener = () => handle.remove();
          });
        })
        .catch(() => {});

      return () => {
        removeBackListener?.();
      };
    }
  }, [applyTheme]);

  const loadProfileAndReactions = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      setFavoriteIds(new Set());
      setLikeIds(new Set());
      return;
    }
    try {
      const p = await SmartDB.ensureUserProfile(u);
      setProfile(p);
    } catch {
      try {
        const p = await SmartDB.getProfile(u.id);
        setProfile(p);
      } catch {
        setProfile(null);
      }
    }
    try {
      const [favs, likes] = await Promise.all([
        SmartDB.getFavoriteIds(u.id),
        SmartDB.getLikeIds(u.id),
      ]);
      setFavoriteIds(new Set(favs));
      setLikeIds(new Set(likes));
    } catch {
      // ignore
    }
  }, []);

  const refreshUserState = useCallback(async () => {
    const { data } = await SmartDB.getClient().auth.getSession();
    const s = data?.session ?? null;
    setSession(s);
    setUser(s?.user ?? null);
    await loadProfileAndReactions(s?.user ?? null);
    setLoadingAuth(false);
  }, [loadProfileAndReactions]);

  const refreshUserReactions = useCallback(async () => {
    if (!user) return;
    try {
      const [favs, likes] = await Promise.all([
        SmartDB.getFavoriteIds(user.id),
        SmartDB.getLikeIds(user.id),
      ]);
      setFavoriteIds(new Set(favs));
      setLikeIds(new Set(likes));
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    let mounted = true;
    SmartDB.getClient()
      .auth.getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        const s = data?.session ?? null;
        setSession(s);
        setUser(s?.user ?? null);
        await loadProfileAndReactions(s?.user ?? null);
        if (mounted) setLoadingAuth(false);
      })
      .catch(() => {
        if (mounted) setLoadingAuth(false);
      });

    const { data: sub } = SmartDB.getClient().auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      loadProfileAndReactions(nextSession?.user ?? null).catch(() => {});
      setLoadingAuth(false);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfileAndReactions]);

  const toggleFavoriteLocal = useCallback(
    async (docId: string) => {
      if (!user) throw new Error('Inicia sesión para guardar favoritos');
      const active = await SmartDB.toggleFavorite(user.id, docId);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (active) next.add(docId);
        else next.delete(docId);
        return next;
      });
      return active;
    },
    [user]
  );

  const toggleLikeLocal = useCallback(
    async (docId: string) => {
      if (!user) throw new Error('Inicia sesión para dar me gusta');
      const liked = await SmartDB.toggleLike(user.id, docId);
      const count = await SmartDB.getLikesCount(docId);
      setLikeIds((prev) => {
        const next = new Set(prev);
        if (liked) next.add(docId);
        else next.delete(docId);
        return next;
      });
      return { liked, count };
    },
    [user]
  );

  const isAdmin = profile?.role === 'admin' || profile?.role === 'superadmin';
  const isSuperAdmin = profile?.role === 'superadmin';

  return (
    <AppContext.Provider
      value={{
        session,
        user,
        profile,
        loadingAuth,
        isAdmin,
        isSuperAdmin,
        favoriteIds,
        likeIds,
        theme,
        toggleTheme,
        showToast,
        refreshUserState,
        refreshUserReactions,
        toggleFavoriteLocal,
        toggleLikeLocal,
      }}
    >
      {children}
      {toasts.length > 0 && (
        <div className="toast-container" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className="toast">
              {t.message}
            </div>
          ))}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
}
