import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      { source: '/convert', destination: '/api/convert' },
      { source: '/.netlify/functions/convert', destination: '/api/convert' },
    ];
  },
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: true },
      { source: '/dashboard.html', destination: '/dashboard', permanent: true },
      { source: '/categories.html', destination: '/categories', permanent: true },
      { source: '/collections.html', destination: '/collections', permanent: true },
      { source: '/collection.html', destination: '/collection', permanent: true },
      { source: '/saved.html', destination: '/saved', permanent: true },
      { source: '/upload.html', destination: '/upload', permanent: true },
      { source: '/viewer.html', destination: '/viewer', permanent: true },
      { source: '/convertidor.html', destination: '/convertidor', permanent: true },
      { source: '/profile.html', destination: '/profile', permanent: true },
      { source: '/login.html', destination: '/login', permanent: true },
      { source: '/offline.html', destination: '/offline', permanent: true },
      { source: '/admin.html', destination: '/admin', permanent: true },
      { source: '/admin/users.html', destination: '/admin/users', permanent: true },
      { source: '/admin/documents.html', destination: '/admin/documents', permanent: true },
      { source: '/admin/categories.html', destination: '/admin/categories', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
};

export default nextConfig;
