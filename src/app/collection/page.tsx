'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { PdfGrid } from '@/components/PdfGrid';
import { useApp } from '@/components/AppProvider';
import { SmartDB } from '@/lib/supabase';
import type { SmartCollection, SmartDocument } from '@/lib/pdf-utils';

function CollectionContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id');
  const { user, showToast } = useApp();

  const [collection, setCollection] = useState<SmartCollection | null>(null);
  const [docs, setDocs] = useState<SmartDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const isOwner = Boolean(user && collection && user.id === collection.user_id);

  const loadData = useCallback(async () => {
    if (!id) {
      setErrorMsg('Colección no encontrada');
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const col = await SmartDB.getCollection(id);
      if (!col) {
        setErrorMsg('Esta colección es privada o no existe');
        setLoading(false);
        return;
      }
      setCollection(col);
      document.title = `${col.name} — Smart Aula`;

      const fetched = await SmartDB.getCollectionDocuments(id);
      const owner = Boolean(user && user.id === col.user_id);
      setDocs(owner ? fetched : fetched.filter((d) => d.isPublic !== false));
    } catch (err) {
      setErrorMsg('No se pudo cargar la colección');
      showToast(err instanceof Error ? err.message : 'Error al cargar colección');
    } finally {
      setLoading(false);
    }
  }, [id, user, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Enlace copiado');
    } catch {
      window.prompt('Copia el enlace de la colección:', window.location.href);
    }
  };

  const handleRemove = async (documentId: string) => {
    if (!id) return;
    if (!window.confirm('¿Quitar este PDF de la colección?')) return;
    try {
      await SmartDB.removeDocumentFromCollection(id, documentId);
      showToast('PDF quitado de la colección');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo quitar');
    }
  };

  return (
    <div className="has-bottom-nav" data-page="collection">
      <Navbar />
      <main className="section">
        <div className="container">
          <div className="collection-view-header">
            <div>
              <h1 className="h2">{collection?.name || 'Colección'}</h1>
              {collection?.description && (
                <p className="text-secondary">{collection.description}</p>
              )}
              <p className="text-muted text-sm">
                {collection
                  ? collection.is_public
                    ? 'Colección compartida'
                    : isOwner
                      ? 'Colección privada'
                      : ''
                  : ''}
              </p>
            </div>
            <div className="flex gap-md">
              <button type="button" className="btn btn--secondary btn--sm" onClick={handleCopy}>
                Copiar enlace
              </button>
              <Link href="/collections" className="btn btn--primary btn--sm">
                Mis colecciones
              </Link>
            </div>
          </div>

          {loading ? (
            <p className="text-muted text-sm">Cargando documentos...</p>
          ) : errorMsg ? (
            <div className="empty-state">
              <p>{errorMsg}</p>
            </div>
          ) : (
            <PdfGrid
              pdfs={docs}
              collectionActions={isOwner}
              onRemoveFromCollection={handleRemove}
              emptyMessage="Esta colección no tiene documentos todavía"
            />
          )}
        </div>
      </main>
      <MobileBottomNav />
    </div>
  );
}

export default function CollectionPage() {
  return (
    <Suspense fallback={<div className="empty-state"><p>Cargando colección...</p></div>}>
      <CollectionContent />
    </Suspense>
  );
}
