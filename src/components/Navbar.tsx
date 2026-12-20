'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from './AppProvider';
import { ThemeToggle } from './ThemeToggle';

export function Navbar() {
  const pathname = usePathname();
  const { user, isAdmin } = useApp();

  const isActive = (target: string) => pathname === target;

  return (
    <header className="navbar">
      <div className="navbar__inner">
        <Link href="/" className="navbar__brand">
          <span className="navbar__logo">SA</span>
          Smart Aula
        </Link>

        <nav className="navbar__nav" aria-label="Principal">
          <Link href="/dashboard?all=1" className={`navbar__link ${isActive('/dashboard') ? 'is-active' : ''}`}>
            Explorar
          </Link>
          <Link href="/categories" className={`navbar__link ${isActive('/categories') ? 'is-active' : ''}`}>
            Categorías
          </Link>
          <Link href="/collections" className={`navbar__link ${isActive('/collections') ? 'is-active' : ''}`}>
            Colecciones
          </Link>
          <Link href="/convertidor" className={`navbar__link ${isActive('/convertidor') ? 'is-active' : ''}`}>
            Convertidor
          </Link>
          <Link href="/upload" className={`navbar__link ${isActive('/upload') ? 'is-active' : ''}`}>
            Subir
          </Link>
          {isAdmin && (
            <Link href="/admin" className={`navbar__link ${pathname?.startsWith('/admin') ? 'is-active' : ''}`}>
              Admin
            </Link>
          )}
        </nav>

        <div className="navbar__actions">
          <ThemeToggle variant="navbar" />
          <Link href={user ? '/profile' : '/login'} id="nav-login" className="btn btn--ghost">
            {user ? 'Perfil' : 'Ingresar'}
          </Link>
        </div>
      </div>
    </header>
  );
}
