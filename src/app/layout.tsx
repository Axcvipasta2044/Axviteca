import type { Metadata, Viewport } from 'next';
import React from 'react';
import { AppProvider } from '@/components/AppProvider';
import { PwaManager } from '@/components/PwaManager';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Smart Aula — Biblioteca Virtual Gratuita',
    template: '%s — Smart Aula',
  },
  description: 'Smart Aula — Biblioteca virtual gratuita. Lee y comparte PDFs educativos desde cualquier dispositivo.',
  applicationName: 'Smart Aula',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    title: 'Smart Aula',
    statusBarStyle: 'default',
  },
  icons: {
    icon: '/assets/icons/favicon.svg',
    apple: '/assets/icons/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#2563eb',
};

const themeInitScript = `
(function () {
  try {
    var theme = localStorage.getItem('smart-aula-theme') === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    if (theme === 'dark') {
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', '#111827');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <AppProvider>
          {children}
          <PwaManager />
        </AppProvider>
      </body>
    </html>
  );
}
