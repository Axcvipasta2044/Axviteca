'use client';

import React, { useEffect, useState } from 'react';
import { isCapacitorNative } from '@/lib/pdf-utils';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isCapacitorNative()) return;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      if (standalone) return;
      try {
        if (localStorage.getItem('pwa-install-dismissed')) return;
      } catch {
        // ignore
      }
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setVisible(true);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setVisible(false);
      try {
        localStorage.removeItem('pwa-install-dismissed');
      } catch {
        // ignore
      }
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    // Register Service Worker on HTTPS or localhost
    const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    if ('serviceWorker' in navigator && (window.isSecureContext || isLocal)) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (!visible || !deferredPrompt) return null;

  const handleInstall = async () => {
    const promptEvent = deferredPrompt;
    setDeferredPrompt(null);
    setVisible(false);
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
    } catch {
      // ignore
    }
  };

  const handleDismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem('pwa-install-dismissed', '1');
    } catch {
      // ignore
    }
  };

  return (
    <div className="pwa-install-banner" role="dialog" aria-label="Instalar Smart Aula">
      <div className="pwa-install-banner__body">
        <div className="pwa-install-banner__message">
          <strong>Instala Smart Aula</strong>
          <span>Agrega esta app a tu pantalla de inicio para acceder rápido.</span>
        </div>
        <div className="pwa-install-banner__actions">
          <button
            type="button"
            className="pwa-install-banner__action pwa-install-banner__action--install"
            onClick={handleInstall}
          >
            Instalar
          </button>
          <button
            type="button"
            className="pwa-install-banner__action pwa-install-banner__action--dismiss"
            onClick={handleDismiss}
          >
            Ahora no
          </button>
        </div>
      </div>
    </div>
  );
}
