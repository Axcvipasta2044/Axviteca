'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bookmark,
  Compass,
  FileCog,
  FolderKanban,
  Home,
  Settings,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from './AppProvider';
import { ThemeToggle } from './ThemeToggle';
import { MobileBottomNav } from './MobileBottomNav';
import { SmartAuth } from '@/lib/auth';
import { initials } from '@/lib/pdf-utils';

interface AppShellProps {
  title: string;
  topbarRight?: React.ReactNode;
  children: React.ReactNode;
  pageKey?: string;
}

export function AppShell({ title, topbarRight, children, pageKey }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, isAdmin, showToast } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const displayName =
    profile?.username || user?.user_metadata?.username || user?.email?.split('@')[0] || 'Invitado';
  const displayEmail = profile?.email || user?.email || 'Explorar gratis';

  const handleLogout = async () => {
    try {
      await SmartAuth.signOut();
      showToast('Sesión cerrada');
      router.push('/');
    } catch {
      showToast('Error al cerrar sesión');
    }
  };

  const closeSidebar = () => setSidebarOpen(false);

  const navItems = [
    { href: '/dashboard', label: 'Inicio', icon: Home },
    { href: '/', label: 'Explorar', icon: Compass },
    { href: '/collections', label: 'Colecciones', icon: FolderKanban },
    { href: '/saved', label: 'Guardados', icon: Bookmark },
    { href: '/upload', label: 'Subir PDF', icon: Upload },
    { href: '/convertidor', label: 'Convertidor', icon: FileCog },
    { href: '/profile', label: 'Perfil', icon: UserIcon },
  ];

  return (
    <div className="app-layout has-bottom-nav" data-page={pageKey}>
      <aside className={`sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Menú">
        <Link href="/" className="sidebar__brand" onClick={closeSidebar}>
          <span className="navbar__logo">SA</span> Smart Aula
        </Link>

        <nav className="sidebar__nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`sidebar__link ${active ? 'is-active' : ''}`}
                onClick={closeSidebar}
              >
                <Icon size={18} strokeWidth={2} />
                <span>{item.label}</span>
              </Link>
            );
          })}
          {isAdmin && (
            <Link
              href="/admin"
              className={`sidebar__link ${pathname?.startsWith('/admin') ? 'is-active' : ''}`}
              onClick={closeSidebar}
            >
              <Settings size={18} strokeWidth={2} />
              <span>Panel Admin</span>
            </Link>
          )}
        </nav>

        <div className="sidebar__footer">
          <ThemeToggle variant="sidebar" showLabel />
          {user ? (
            <button
              type="button"
              id="logout-btn"
              className="sidebar__logout btn btn--ghost btn--sm"
              onClick={handleLogout}
            >
              Cerrar sesión
            </button>
          ) : (
            <Link
              href="/login"
              className="sidebar__logout btn btn--primary btn--sm"
              onClick={closeSidebar}
            >
              Ingresar
            </Link>
          )}
          <Link href={user ? '/profile' : '/login'} className="sidebar__user" onClick={closeSidebar}>
            <span className="sidebar__avatar">
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt=""
                  style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                />
              ) : user ? (
                initials(displayName)
              ) : (
                '?'
              )}
            </span>
            <div>
              <div className="sidebar__user-name">{displayName}</div>
              <div className="sidebar__user-email">{displayEmail}</div>
            </div>
          </Link>
        </div>
      </aside>

      <div
        className={`sidebar-overlay ${sidebarOpen ? 'is-visible' : ''}`}
        onClick={closeSidebar}
        aria-hidden="true"
      />

      <div className="app-main">
        <header className="topbar">
          <div className="topbar__left">
            <button
              type="button"
              className="topbar__menu-btn"
              aria-label="Menú"
              onClick={() => setSidebarOpen(true)}
            >
              ☰
            </button>
            <h1 className="topbar__title">{title}</h1>
          </div>
          {topbarRight && <div className="topbar__actions">{topbarRight}</div>}
        </header>

        <div className="app-content">{children}</div>
      </div>

      <MobileBottomNav />
    </div>
  );
}
