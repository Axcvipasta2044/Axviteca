'use client';

import React from 'react';
import { useApp } from './AppProvider';

interface ThemeToggleProps {
  variant?: 'navbar' | 'sidebar' | 'compact' | 'floating';
  showLabel?: boolean;
}

export function ThemeToggle({ variant = 'navbar', showLabel = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useApp();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`theme-toggle theme-toggle--${variant}`}
      data-theme-toggle=""
      aria-pressed={isDark}
      aria-label={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
      title={isDark ? 'Modo claro' : 'Modo oscuro'}
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        {isDark ? (
          <span>☀</span>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z" />
          </svg>
        )}
      </span>
      {showLabel && (
        <span className="theme-toggle__label">{isDark ? 'Modo claro' : 'Modo oscuro'}</span>
      )}
    </button>
  );
}
