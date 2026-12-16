'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from './AppProvider';
import { ThemeToggle } from './ThemeToggle';

export function Navbar() {
  const pathname = usePathname();
  const { user, isAdmin } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleMenu = () => setMobileOpen((prev) => !prev);
  const closeMenu = () => setMobileOpen(false);

  const isActive = (target: string) => pathname === target;

  return (
    <header className="navbar">
      <div className="navbar__inner">
        <Link href="/" className="navbar__brand" onClick={closeMenu}>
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
          <Link href="/upload" id="nav-upload" className="btn btn--primary">
            Subir PDF
          </Link>
          <button
            type="button"
            className="navbar__toggle"
            aria-label="Menú"
            aria-expanded={mobileOpen}
            onClick={toggleMenu}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        </div>

        <div className={`navbar__mobile ${mobileOpen ? 'is-open' : ''}`}>
          <Link href="/dashboard?all=1" onClick={closeMenu}>Explorar</Link>
          <Link href="/categories" onClick={closeMenu}>Categorías</Link>
          <Link href="/collections" onClick={closeMenu}>Colecciones</Link>
          <Link href="/saved" onClick={closeMenu}>Guardados</Link>
          <Link href="/convertidor" onClick={closeMenu}>Convertidor</Link>
          <Link href="/upload" onClick={closeMenu}>Subir PDF</Link>
          {isAdmin && (
            <Link href="/admin" onClick={closeMenu}>Panel Admin</Link>
          )}
          <Link href={user ? '/profile' : '/login'} id="nav-login-mobile" onClick={closeMenu}>
            {user ? 'Perfil' : 'Ingresar'}
          </Link>
        </div>
      </div>
    </header>
  );
}
