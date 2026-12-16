'use client';

import React from 'react';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function OfflinePage() {
  return (
    <>
      <main className="offline-page">
        <section className="offline-panel" aria-labelledby="offline-title">
          <img
            className="offline-logo"
            src="/assets/icons/logo-smart-aula.svg"
            alt="Smart Aula"
            width={72}
            height={72}
          />
          <h1 id="offline-title" className="offline-title">
            No tienes conexión
          </h1>
          <p className="offline-copy">
            Puedes seguir usando las páginas disponibles sin conexión. Vuelve a intentarlo cuando recuperes Internet.
          </p>
          <button
            type="button"
            className="btn btn--primary btn--lg"
            onClick={() => window.location.reload()}
          >
            Volver a intentar
          </button>
        </section>
      </main>
      <ThemeToggle variant="floating" />
    </>
  );
}
