'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { PdfGrid } from '@/components/PdfGrid';
import { useApp } from '@/components/AppProvider';
import { SmartDB } from '@/lib/supabase';
import type { SmartDocument } from '@/lib/pdf-utils';

export default function SavedPage() {
  const router = useRouter();
  const { user, loadingAuth, showToast } = useApp();
  const [docs, setDocs] = useState<SmartDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!loadingAuth && !user) {
      router.replace('/login?redirect=/saved');
    }
  }, [loadingAuth, user, router]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    SmartDB.getFavoriteDocuments(user.id)
      .then((list) => setDocs(list))
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'No se pudieron cargar tus guardados');
        setDocs([]);
      })
      .finally(() => setLoading(false));
  }, [user, showToast]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter((doc) =>
      `${doc.title || ''} ${doc.author || ''} ${doc.category || ''}`.toLowerCase().includes(q)
    );
  }, [docs, search]);

  return (
    <AppShell
      title="Guardados"
      pageKey="saved"
      topbarRight={
        <>
          <div className="searchbar topbar-search">
            <input
              type="search"
              className="searchbar__input"
              placeholder="Buscar guardados..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Link href="/dashboard" className="btn btn--secondary btn--sm">
            Biblioteca
          </Link>
        </>
      }
    >
      <div className="section-header" style={{ marginBottom: '1rem' }}>
        <div>
          <h2 className="h3">Tus libros guardados</h2>
          <p className="text-secondary">
            {loading
              ? 'Cargando guardados...'
              : `${filtered.length} libro${filtered.length !== 1 ? 's' : ''} guardado${filtered.length !== 1 ? 's' : ''}`}
          </p>
        </div>
      </div>

      {!loading && <PdfGrid pdfs={filtered} emptyMessage="Aún no tienes libros guardados" />}
    </AppShell>
  );
}
