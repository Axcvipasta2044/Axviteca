'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, FolderKanban, Home, Upload, User } from 'lucide-react';

export function MobileBottomNav() {
  const pathname = usePathname();

  const items = [
    { href: '/', label: 'Inicio', icon: Home, match: (p: string) => p === '/' },
    { href: '/dashboard?all=1', label: 'Biblioteca', icon: BookOpen, match: (p: string) => p === '/dashboard' || p === '/categories' },
    { href: '/upload', label: 'Subir', icon: Upload, match: (p: string) => p === '/upload' || p === '/convertidor' },
    { href: '/collections', label: 'Colecciones', icon: FolderKanban, match: (p: string) => p === '/collections' || p === '/collection' || p === '/saved' },
    { href: '/profile', label: 'Perfil', icon: User, match: (p: string) => p === '/profile' || p === '/login' },
  ];

  return (
    <nav className="mobile-bottom-nav" aria-label="Navegación móvil">
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.match(pathname || '/');
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`mobile-bottom-nav__item ${active ? 'is-active' : ''}`}
          >
            <Icon size={20} strokeWidth={2} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
