'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { useApp } from '@/components/AppProvider';
import { SmartDB } from '@/lib/supabase';
import type { SmartCollection } from '@/lib/pdf-utils';

interface CollectionWithCount extends SmartCollection {
  docCount: number;
}

export default function CollectionsPage() {
  const router = useRouter();
  const { user, loadingAuth, showToast } = useApp();
  const [collections, setCollections] = useState<CollectionWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (!loadingAuth && !user) {
      router.replace('/login?redirect=/collections');
    }
  }, [loadingAuth, user, router]);

  const loadCollections = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await SmartDB.getCollections(user.id);
      const withCounts = await Promise.all(
        list.map(async (col) => {
          const docs = await SmartDB.getCollectionDocuments(col.id).catch(() => []);
          return { ...col, docCount: docs.length };
        })
      );
      setCollections(withCounts);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cargar colecciones');
      setCollections([]);
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadCollections();
  }, [loadCollections]);

  useEffect(() => {
    const close = () => setOpenMenuId(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;
    setCreating(true);
    try {
      await SmartDB.createCollection(user.id, { name: name.trim(), description: description.trim() });
      setName('');
      setDescription('');
      showToast('Colección creada');
      await loadCollections();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo crear');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleVisibility = async (col: CollectionWithCount) => {
    if (!user) return;
    const nextPublic = !col.is_public;
    setCollections((prev) =>
      prev.map((c) => (c.id === col.id ? { ...c, is_public: nextPublic } : c))
    );
    try {
      await SmartDB.updateCollection(col.id, user.id, { is_public: nextPublic });
    } catch (err) {
      setCollections((prev) =>
        prev.map((c) => (c.id === col.id ? { ...c, is_public: col.is_public } : c))
      );
      showToast(err instanceof Error ? err.message : 'No se pudo cambiar la visibilidad');
    }
  };

  const handleCopyLink = async (collectionId: string) => {
    const url = `${window.location.origin}/collection?id=${encodeURIComponent(collectionId)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Enlace copiado');
    } catch {
      window.prompt('Copia el enlace de la colección:', url);
    }
  };

  const handleRename = async (col: CollectionWithCount) => {
    if (!user) return;
    const nextName = window.prompt('Nuevo nombre de la colección:', col.name);
    if (!nextName || !nextName.trim()) return;
    const nextDesc =
      window.prompt('Descripción:', col.description || '') ?? (col.description || '');
    try {
      await SmartDB.updateCollection(col.id, user.id, { name: nextName, description: nextDesc });
      showToast('Colección actualizada');
      await loadCollections();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar');
    }
  };

  const handleDelete = async (col: CollectionWithCount) => {
    if (!user) return;
    if (!window.confirm(`¿Eliminar "${col.name}"?`)) return;
    try {
      await SmartDB.deleteCollection(col.id, user.id);
      showToast('Colección eliminada');
      await loadCollections();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar');
    }
  };

  return (
    <AppShell
      title="Mis colecciones"
      pageKey="collections"
      topbarRight={
        <Link href="/dashboard" className="btn btn--secondary btn--sm">
          Biblioteca
        </Link>
      }
    >
      <div className="collections-toolbar">
        <div>
          <h2 className="h3">Organiza tus PDFs</h2>
          <p className="text-muted">
            Crea colecciones privadas o compártelas con un enlace público.
          </p>
        </div>
      </div>

      <form className="collection-form" onSubmit={handleCreate}>
        <div className="input-group">
          <label className="input-label" htmlFor="collection-name">
            Nombre
          </label>
          <input
            id="collection-name"
            className="input"
            placeholder="Ej: Álgebra para examen"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="input-group">
          <label className="input-label" htmlFor="collection-description">
            Descripción
          </label>
          <input
            id="collection-description"
            className="input"
            placeholder="Opcional"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn--primary" disabled={creating}>
          {creating ? 'Creando...' : 'Crear colección'}
        </button>
      </form>

      <div className="collections-grid">
        {loading ? (
          <p className="text-muted text-sm">Cargando colecciones...</p>
        ) : !collections.length ? (
          <div className="empty-state">
            <p>Aún no tienes colecciones</p>
            <p className="text-muted text-sm">Crea una y agrega PDFs desde la biblioteca.</p>
          </div>
        ) : (
          collections.map((col) => (
            <article key={col.id} className="collection-card">
              <div className="collection-card__head">
                <div>
                  <Link href={`/collection?id=${encodeURIComponent(col.id)}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <h3 className="collection-card__title">{col.name}</h3>
                  </Link>
                  <p className="collection-card__meta">
                    {col.docCount} documento{col.docCount !== 1 ? 's' : ''}
                  </p>
                </div>

                <div className="collection-card__side">
                  <button
                    type="button"
                    className={`collection-badge ${col.is_public ? '' : 'collection-badge--private'}`}
                    onClick={() => handleToggleVisibility(col)}
                  >
                    {col.is_public ? 'Compartida' : 'Privada'}
                  </button>

                  <div
                    className={`collection-card__menu ${openMenuId === col.id ? 'is-open' : ''}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="collection-card__menu-trigger"
                      aria-label="Acciones de la colección"
                      aria-expanded={openMenuId === col.id}
                      onClick={() => setOpenMenuId((prev) => (prev === col.id ? null : col.id))}
                    >
                      ⋮
                    </button>
                    <div className="collection-card__menu-panel" onClick={() => setOpenMenuId(null)}>
                      <Link
                        href={`/collection?id=${encodeURIComponent(col.id)}`}
                        className="collection-card__menu-item"
                      >
                        Abrir
                      </Link>
                      <button
                        type="button"
                        className="collection-card__menu-item"
                        onClick={() => handleRename(col)}
                      >
                        Renombrar
                      </button>
                      <button
                        type="button"
                        className="collection-card__menu-item"
                        onClick={() => handleCopyLink(col.id)}
                      >
                        Copiar enlace
                      </button>
                      <button
                        type="button"
                        className="collection-card__menu-item collection-card__menu-item--danger"
                        onClick={() => handleDelete(col)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              {col.description && <p className="text-sm text-secondary">{col.description}</p>}
            </article>
          ))
        )}
      </div>
    </AppShell>
  );
}
