'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  categoryUrl,
  downloadPdf,
  filterTitle,
  getDocumentCategories,
  type SmartDocument,
} from '@/lib/pdf-utils';
import { SmartDB } from '@/lib/supabase';
import { useApp } from './AppProvider';
import { PdfThumbnail } from './PdfThumbnail';

interface PdfCardProps {
  pdf: SmartDocument;
  ownerActions?: boolean;
  collectionActions?: boolean;
  onEdit?: (docId: string) => void;
  onDelete?: (docId: string) => void;
  onRemoveFromCollection?: (docId: string) => void;
  onOpenCollectionPicker?: (pdf: SmartDocument) => void;
}

export function PdfCard({
  pdf,
  ownerActions = false,
  collectionActions = false,
  onEdit,
  onDelete,
  onRemoveFromCollection,
  onOpenCollectionPicker,
}: PdfCardProps) {
  const router = useRouter();
  const { user, favoriteIds, likeIds, toggleFavoriteLocal, toggleLikeLocal, showToast } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [likesCount, setLikesCount] = useState<number>(pdf.likes_count || 0);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isFav = favoriteIds.has(pdf.id);
  const isLiked = likeIds.has(pdf.id);
  const categories = getDocumentCategories(pdf);
  const visibleCats = categories.slice(0, 2);
  const hiddenCount = Math.max(categories.length - visibleCats.length, 0);

  useEffect(() => {
    let active = true;
    SmartDB.getLikesCount(pdf.id)
      .then((c) => {
        if (active) setLikesCount(c);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pdf.id]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const openViewer = () => {
    router.push(`/viewer?id=${encodeURIComponent(pdf.id)}`);
  };

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      showToast('Inicia sesión para dar me gusta');
      setTimeout(() => router.push('/login'), 700);
      return;
    }
    try {
      const { liked, count } = await toggleLikeLocal(pdf.id);
      setLikesCount(count);
      showToast(liked ? 'Te gusta' : 'Ya no te gusta');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al procesar like');
    }
  };

  const handleFav = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      showToast('Inicia sesión para guardar favoritos');
      setTimeout(() => router.push('/login'), 700);
      return;
    }
    try {
      const active = await toggleFavoriteLocal(pdf.id);
      showToast(active ? 'Guardado' : 'Eliminado');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar');
    }
  };

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMenuOpen(false);
    downloadPdf(pdf.file_url, pdf.title, showToast);
    SmartDB.incrementDownloads(pdf.id).catch(() => {});
  };

  return (
    <article
      className="pdf-card"
      data-pdf-id={pdf.id}
      tabIndex={0}
      onClick={openViewer}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) openViewer();
      }}
    >
      <div className="pdf-card__thumb">
        <PdfThumbnail fileUrl={pdf.file_url} />
        <div className="pdf-card__badges">
          {visibleCats.map((cat) => (
            <Link
              key={cat}
              className="pdf-card__badge"
              href={categoryUrl(cat)}
              onClick={(e) => e.stopPropagation()}
            >
              {cat}
            </Link>
          ))}
          {hiddenCount > 0 && (
            <span className="pdf-card__badge pdf-card__badge--more">+{hiddenCount}</span>
          )}
        </div>
      </div>

      <div className="pdf-card__body">
        <div className="pdf-card__header">
          <h3 className="pdf-card__title">{filterTitle(pdf.title)}</h3>
          <div
            ref={menuRef}
            className={`pdf-card__menu ${menuOpen ? 'is-open' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="pdf-card__menu-trigger"
              aria-label="Acciones del documento"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              ⋮
            </button>
            <div className="pdf-card__menu-panel">
              <button
                type="button"
                className="pdf-card__menu-item"
                onClick={() => {
                  setMenuOpen(false);
                  if (!user) {
                    showToast('Inicia sesión para usar colecciones');
                    setTimeout(() => router.push('/login'), 700);
                    return;
                  }
                  onOpenCollectionPicker?.(pdf);
                }}
              >
                Agregar a colección
              </button>
              {pdf.file_url && (
                <button
                  type="button"
                  className="pdf-card__menu-item pdf-card__download"
                  onClick={handleDownload}
                >
                  Descargar
                </button>
              )}
              {ownerActions && (
                <>
                  <button
                    type="button"
                    className="pdf-card__menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit?.(pdf.id);
                    }}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="pdf-card__menu-item pdf-card__menu-item--danger"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete?.(pdf.id);
                    }}
                  >
                    Eliminar
                  </button>
                </>
              )}
              {collectionActions && (
                <button
                  type="button"
                  className="pdf-card__menu-item pdf-card__menu-item--danger"
                  onClick={() => {
                    setMenuOpen(false);
                    onRemoveFromCollection?.(pdf.id);
                  }}
                >
                  Quitar de colección
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="text-muted text-sm">
          {pdf.author} · {pdf.views || 0} vistas
        </p>

        <div className="pdf-card__meta">
          <span>{pdf.createdAt || ''}</span>
          <div className="pdf-card__likes">
            <button
              type="button"
              className={`pdf-card__like ${isLiked ? 'is-active' : ''}`}
              aria-label="Me gusta"
              onClick={handleLike}
            >
              ❤
            </button>
            <span className="pdf-card__likes-count">{likesCount}</span>
          </div>
          <button
            type="button"
            className={`pdf-card__favorite ${isFav ? 'is-active' : ''}`}
            aria-label="Favorito"
            onClick={handleFav}
          >
            {isFav ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
