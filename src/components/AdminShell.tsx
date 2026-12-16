'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { useApp } from './AppProvider';
import { ThemeToggle } from './ThemeToggle';
import { SmartAuth } from '@/lib/auth';
import { initials } from '@/lib/pdf-utils';
import '@/styles/admin.css';

interface AdminShellProps {
  title: string;
  activePage: 'dashboard' | 'users' | 'documents' | 'categories';
  topbarActions?: React.ReactNode;
  onRefresh?: () => void;
  children: React.ReactNode;
}

export function AdminShell({ title, activePage, topbarActions, onRefresh, children }: AdminShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, profile, loadingAuth, isAdmin, isSuperAdmin } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!loadingAuth && !user) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname || '/admin')}`);
    }
  }, [loadingAuth, user, router, pathname]);

  if (loadingAuth) {
    return (
      <div className="admin-empty-state" style={{ minHeight: '100dvh' }}>
        <p>Verificando permisos de administrador...</p>
      </div>
    );
  }

  if (!user) return null;

  if (!isAdmin) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100dvh',
          flexDirection: 'column',
          gap: '16px',
          padding: '1.5rem',
          textAlign: 'center',
        }}
      >
        <h1 style={{ fontSize: '24px', margin: 0 }}>Acceso Denegado</h1>
        <p className="text-secondary" style={{ margin: 0 }}>
          No tienes permisos para acceder al panel admin.
        </p>
        <Link href="/dashboard" className="btn btn--primary">
          Volver a la biblioteca
        </Link>
      </div>
    );
  }

  const displayName = profile?.username || user.email || 'Admin';
  const roleLabel = isSuperAdmin ? 'Superadmin' : 'Admin';

  const handleLogout = async () => {
    await SmartAuth.signOut();
    router.push('/');
  };

  const links = [
    { key: 'dashboard', href: '/admin', icon: 'DB', label: 'Dashboard' },
    { key: 'users', href: '/admin/users', icon: 'US', label: 'Usuarios' },
    { key: 'documents', href: '/admin/documents', icon: 'PDF', label: 'Documentos' },
    { key: 'categories', href: '/admin/categories', icon: 'CAT', label: 'Categorías' },
  ] as const;

  return (
    <div className="admin-wrapper">
      <aside className={`admin-sidebar ${menuOpen ? 'is-open' : ''}`} id="admin-sidebar">
        <div className="admin-sidebar__header">
          <Link href="/admin" className="admin-sidebar__logo" onClick={() => setMenuOpen(false)}>
            <div className="admin-sidebar__logo-icon">
              <img src="/assets/icons/logo-smart-aula.svg" alt="Smart Aula" />
            </div>
            <span>Smart Aula</span>
          </Link>
        </div>

        <nav className="admin-sidebar__nav">
          {links.map((item) => (
            <li key={item.key} className="admin-sidebar__item">
              <Link
                href={item.href}
                className={`admin-sidebar__link ${activePage === item.key ? 'is-active' : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                <span className="admin-sidebar__icon">{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            </li>
          ))}
        </nav>

        <div className="admin-sidebar__footer">
          <div className="admin-user-card">
            <div className="admin-user-avatar">
              {profile?.avatar ? (
                <img src={profile.avatar} alt={displayName} />
              ) : (
                initials(displayName)
              )}
            </div>
            <div className="admin-user-info">
              <span className="admin-user-name">{displayName}</span>
              <span className="admin-user-role">{roleLabel}</span>
            </div>
          </div>
          <Link
            href="/dashboard"
            className="admin-btn admin-btn--secondary admin-btn--sm admin-btn--block"
          >
            Volver al sitio
          </Link>
          <button
            type="button"
            className="admin-btn admin-btn--danger admin-btn--sm admin-btn--block"
            onClick={handleLogout}
          >
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div
        className={`admin-overlay ${menuOpen ? 'is-visible' : ''}`}
        onClick={() => setMenuOpen(false)}
      />

      <main className="admin-main">
        <div className="admin-topbar">
          <button
            type="button"
            className="admin-topbar__menu"
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
          <h1 className="admin-topbar__title">{title}</h1>
          <div className="admin-topbar__actions">
            {topbarActions}
            {onRefresh && (
              <button
                type="button"
                className="admin-btn--icon"
                title="Actualizar"
                aria-label="Actualizar"
                onClick={onRefresh}
              >
                <RefreshCw size={16} />
              </button>
            )}
            <ThemeToggle variant="compact" />
          </div>
        </div>

        <div className="admin-content">{children}</div>
      </main>
    </div>
  );
}
