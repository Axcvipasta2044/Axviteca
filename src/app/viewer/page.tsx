'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FolderPlus,
  Heart,
  Maximize2,
  MessageSquare,
  MoreVertical,
  Star,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { ThemeToggle } from '@/components/ThemeToggle';
import { DocumentEditorModal } from '@/components/DocumentEditorModal';
import { CollectionPickerModal } from '@/components/CollectionPickerModal';
import { SmartDB } from '@/lib/supabase';
import {
  downloadPdf,
  filterTitle,
  type SmartCategory,
  type SmartDocument,
} from '@/lib/pdf-utils';

function ViewerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get('id');
  const { user, favoriteIds, likeIds, toggleFavoriteLocal, toggleLikeLocal, showToast } = useApp();

  const [docMeta, setDocMeta] = useState<SmartDocument | null>(null);
  const [categories, setCategories] = useState<SmartCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.25);
  const [mobileZoom, setMobileZoom] = useState(1.08);
  const [likesCount, setLikesCount] = useState(0);

  const [comments, setComments] = useState<Array<{ id: string; author: string; text: string; date: string }>>([]);
  const [commentText, setCommentText] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [showCollectionPicker, setShowCollectionPicker] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfDocRef = useRef<any>(null);
  const renderTaskRef = useRef<{ cancel?: () => void } | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const isFav = id ? favoriteIds.has(id) : false;
  const isLiked = id ? likeIds.has(id) : false;
  const isOwner = Boolean(user && docMeta && user.id === docMeta.userId);

  const loadComments = useCallback(async () => {
    if (!id) return;
    try {
      const list = await SmartDB.getComments(id);
      setComments(list);
    } catch {
      setComments([]);
    }
  }, [id]);

  // Load document metadata & PDF.js document
  useEffect(() => {
    if (!id) {
      setErrorMsg('Documento no encontrado');
      setLoading(false);
      return;
    }

    let cancelled = false;
    let objectUrl = '';

    async function init() {
      setLoading(true);
      setErrorMsg('');
      try {
        const meta = await SmartDB.getDocument(id!);
        if (cancelled) return;
        if (!meta) {
          setErrorMsg('Documento no encontrado');
          setLoading(false);
          return;
        }
        setDocMeta(meta);
        document.title = `${filterTitle(meta.title)} — Smart Aula`;

        const [cats, count] = await Promise.all([
          SmartDB.getCategories().catch(() => []),
          SmartDB.getLikesCount(id!).catch(() => meta.likes_count || 0),
        ]);
        if (cancelled) return;
        setCategories(cats);
        setLikesCount(count);

        SmartDB.incrementViews(id!, user?.id).catch(() => {});
        loadComments();

        const accessUrl = await SmartDB.getDocumentAccessUrl(meta, user?.id).catch(() => meta.file_url);
        let src = accessUrl;
        try {
          const res = await fetch(accessUrl, { mode: 'cors' });
          if (res.ok) {
            const blob = await res.blob();
            objectUrl = URL.createObjectURL(blob);
            src = objectUrl;
          }
        } catch {
          // fallback to direct URL
        }

        const pdfjs = await import('pdfjs-dist');
        if (!pdfjs.GlobalWorkerOptions.workerSrc) {
          pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
        }
        const pdfDoc = await pdfjs.getDocument(src).promise;
        if (cancelled) return;

        pdfDocRef.current = pdfDoc;
        setNumPages(pdfDoc.numPages);

        let initialPage = 1;
        if (user) {
          const progressMap = await SmartDB.getReadingProgress(user.id).catch(
            () => ({} as Record<string, { lastPage?: number }>)
          );
          const saved = progressMap[id!]?.lastPage;
          if (saved && saved >= 1 && saved <= pdfDoc.numPages) {
            initialPage = saved;
          }
        }
        setPageNum(initialPage);
      } catch (err) {
        console.error('Viewer error:', err);
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'No se pudo cargar el PDF');
          showToast('No se pudo cargar el PDF');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, user, loadComments, showToast]);

  const renderPage = useCallback(async () => {
    const pdfDoc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!pdfDoc || !canvas || pageNum < 1) return;

    try {
      renderTaskRef.current?.cancel?.();
    } catch {
      // ignore cancel errors
    }

    try {
      const page = await pdfDoc.getPage(pageNum);
      const isMobileView = window.matchMedia('(max-width: 719px)').matches;

      let effectiveScale = scale;
      if (isMobileView) {
        const availableWidth = (wrapRef.current?.clientWidth || window.innerWidth) - 12;
        const baseViewport = page.getViewport({ scale: 1 });
        effectiveScale = (availableWidth / baseViewport.width) * mobileZoom;
      }

      const viewport = page.getViewport({ scale: effectiveScale });
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const task = page.render({ canvasContext: ctx, viewport });
      renderTaskRef.current = task;
      await task.promise;

      if (user && id && pdfDoc.numPages > 0) {
        SmartDB.upsertReadingProgress(user.id, id, {
          currentPage: pageNum,
          totalPages: pdfDoc.numPages,
          progress: Math.round((pageNum / pdfDoc.numPages) * 100),
        }).catch(() => {});
      }
    } catch (err) {
      if ((err as { name?: string })?.name !== 'RenderingCancelledException') {
        console.error('Render page error:', err);
      }
    }
  }, [pageNum, scale, mobileZoom, user, id]);

  useEffect(() => {
    if (!loading && numPages > 0) {
      renderPage();
    }
  }, [loading, numPages, renderPage]);

  useEffect(() => {
    const onResize = () => renderPage();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [renderPage]);

  const goPrev = useCallback(() => setPageNum((p) => Math.max(1, p - 1)), []);
  const goNext = useCallback(() => setPageNum((p) => (numPages ? Math.min(numPages, p + 1) : p)), [numPages]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.closest('input, textarea, select, button') || target.isContentEditable)) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrev();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
      } else if (event.key === 'Escape') {
        setActionsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goPrev, goNext]);

  const handleZoomIn = () => {
    if (window.matchMedia('(max-width: 719px)').matches) {
      setMobileZoom((z) => Math.min(z + 0.15, 2.5));
    } else {
      setScale((s) => Math.min(s + 0.15, 3));
    }
  };

  const handleZoomOut = () => {
    if (window.matchMedia('(max-width: 719px)').matches) {
      setMobileZoom((z) => Math.max(z - 0.15, 0.6));
    } else {
      setScale((s) => Math.max(s - 0.15, 0.5));
    }
  };

  const handleFavorite = async () => {
    if (!id) return;
    if (!user) {
      showToast('Inicia sesión para guardar');
      setTimeout(() => router.push('/login'), 700);
      return;
    }
    try {
      const active = await toggleFavoriteLocal(id);
      showToast(active ? 'Guardado en favoritos' : 'Eliminado de favoritos');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar');
    }
  };

  const handleLike = async () => {
    if (!id) return;
    if (!user) {
      showToast('Inicia sesión para dar me gusta');
      setTimeout(() => router.push('/login'), 700);
      return;
    }
    try {
      const { liked, count } = await toggleLikeLocal(id);
      setLikesCount(count);
      showToast(liked ? 'Te gusta' : 'Ya no te gusta');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo procesar like');
    }
  };

  const handleDownload = () => {
    if (!docMeta?.file_url) return;
    downloadPdf(docMeta.file_url, docMeta.title || 'doc', showToast);
    if (id) SmartDB.incrementDownloads(id).catch(() => {});
  };

  const handleDelete = async () => {
    if (!user || !docMeta || !id) return;
    if (!window.confirm(`¿Eliminar "${docMeta.title}"? Esta acción no se puede deshacer.`)) return;
    try {
      await SmartDB.deleteDocument(id, user.id);
      showToast('PDF eliminado');
      router.push('/profile');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar');
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    if (!user) {
      showToast('Inicia sesión para comentar');
      return;
    }
    const text = commentText.trim();
    if (!text) return;
    try {
      await SmartDB.addComment(user.id, id, text);
      setCommentText('');
      await loadComments();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al comentar');
    }
  };

  return (
    <div className="viewer-body">
      <header className="viewer-toolbar">
        <div className="viewer-toolbar__left">
          <Link href="/dashboard?all=1" className="btn btn--ghost btn--icon" aria-label="Volver">
            <ArrowLeft size={18} />
          </Link>
          <span id="viewer-title" className="viewer-toolbar__title">
            {docMeta ? filterTitle(docMeta.title) : 'Cargando...'}
          </span>
        </div>

        <div className="viewer-pager" style={{ display: 'flex' }}>
          <button type="button" id="prev-page" className="btn btn--ghost btn--icon" onClick={goPrev} disabled={pageNum <= 1} aria-label="Página anterior">
            <ChevronLeft size={18} />
          </button>
          <span className="text-sm" style={{ whiteSpace: 'nowrap' }}>
            <strong id="page-num">{pageNum}</strong> / <span id="page-count">{numPages || '—'}</span>
          </span>
          <button type="button" id="next-page" className="btn btn--ghost btn--icon" onClick={goNext} disabled={numPages > 0 && pageNum >= numPages} aria-label="Página siguiente">
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="viewer-toolbar__right">
          <button type="button" id="zoom-out" className="btn btn--ghost btn--icon" onClick={handleZoomOut} aria-label="Alejar">
            <ZoomOut size={18} />
          </button>
          <button type="button" id="zoom-in" className="btn btn--ghost btn--icon" onClick={handleZoomIn} aria-label="Acercar">
            <ZoomIn size={18} />
          </button>

          <button
            type="button"
            id="viewer-sidebar-toggle"
            className="btn btn--ghost btn--icon"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Comentarios"
            style={{ display: 'inline-flex' }}
          >
            <MessageSquare size={18} />
          </button>

          <div className={`viewer-actions ${actionsOpen ? 'is-open' : ''}`}>
            <button
              type="button"
              id="viewer-more-toggle"
              className="btn btn--ghost btn--icon viewer-more-toggle"
              aria-label="Más acciones"
              aria-expanded={actionsOpen}
              onClick={() => setActionsOpen((v) => !v)}
            >
              <MoreVertical size={18} />
            </button>

            <div className="viewer-actions__menu" onClick={() => setActionsOpen(false)}>
              <button
                type="button"
                id="viewer-like"
                className={`btn btn--ghost btn--sm ${isLiked ? 'is-active' : ''}`}
                onClick={handleLike}
                aria-label="Me gusta"
              >
                <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} />
                <span id="viewer-like-count">{likesCount}</span>
              </button>

              <button
                type="button"
                id="viewer-favorite"
                className={`btn btn--ghost btn--sm ${isFav ? 'is-active' : ''}`}
                onClick={handleFavorite}
                aria-label="Guardar favorito"
              >
                <Star size={16} fill={isFav ? 'currentColor' : 'none'} />
                <span className="viewer-action-label">Guardar</span>
              </button>

              <button
                type="button"
                id="viewer-collection"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  if (!user) {
                    showToast('Inicia sesión para usar colecciones');
                    setTimeout(() => router.push('/login'), 700);
                    return;
                  }
                  setShowCollectionPicker(true);
                }}
              >
                <FolderPlus size={16} />
                <span className="viewer-action-label">Colección</span>
              </button>

              <button
                type="button"
                id="viewer-download"
                className="btn btn--ghost btn--sm"
                onClick={handleDownload}
              >
                <Download size={16} />
                <span className="viewer-action-label">Descargar</span>
              </button>

              <button
                type="button"
                id="viewer-fullscreen"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  if (!document.fullscreenElement) wrapRef.current?.requestFullscreen?.();
                  else document.exitFullscreen?.();
                }}
              >
                <Maximize2 size={16} />
                <span className="viewer-action-label">Pantalla completa</span>
              </button>

              {isOwner && (
                <>
                  <button
                    type="button"
                    id="viewer-edit"
                    className="btn btn--secondary btn--sm"
                    onClick={() => setShowEditor(true)}
                  >
                    <Edit3 size={16} />
                    <span className="viewer-action-label">Editar</span>
                  </button>
                  <button
                    type="button"
                    id="viewer-delete"
                    className="btn btn--ghost btn--sm"
                    onClick={handleDelete}
                  >
                    <Trash2 size={16} />
                    <span className="viewer-action-label">Eliminar</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <ThemeToggle variant="compact" />
        </div>
      </header>

      <div className="viewer-main">
        <div
          ref={wrapRef}
          className="viewer-canvas"
          onTouchStart={(e) => {
            const t = e.changedTouches?.[0];
            if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const start = touchStartRef.current;
            touchStartRef.current = null;
            const t = e.changedTouches?.[0];
            if (!start || !t) return;
            const dx = t.clientX - start.x;
            const dy = t.clientY - start.y;
            if (Math.abs(dx) < 85 || Math.abs(dx) <= Math.abs(dy)) return;
            if (dx < 0) goNext();
            else goPrev();
          }}
        >
          {loading ? (
            <div className="empty-state">
              <p>Cargando documento PDF...</p>
            </div>
          ) : errorMsg ? (
            <div className="empty-state">
              <p>{errorMsg}</p>
              <Link href="/dashboard?all=1" className="btn btn--primary btn--sm mt-md">
                Volver a la biblioteca
              </Link>
            </div>
          ) : (
            <canvas ref={canvasRef} id="pdf-canvas" />
          )}
        </div>

        <aside className={`viewer-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
          <div className="viewer-sidebar__header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Comentarios ({comments.length})</span>
            <button
              type="button"
              className="btn btn--ghost btn--icon"
              onClick={() => setSidebarOpen(false)}
              aria-label="Cerrar comentarios"
            >
              ✕
            </button>
          </div>

          <div className="viewer-sidebar__body">
            {docMeta?.description && (
              <div style={{ marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border-light)' }}>
                <strong className="text-sm">Descripción</strong>
                <p className="text-secondary text-sm" style={{ marginTop: '0.35rem' }}>
                  {docMeta.description}
                </p>
              </div>
            )}

            <div id="comments-list">
              {comments.length ? (
                comments.map((c) => (
                  <div key={c.id} className="comment">
                    <div className="comment__author">
                      {c.author} · {c.date}
                    </div>
                    <p>{c.text}</p>
                  </div>
                ))
              ) : (
                <p className="text-muted text-sm">Sin comentarios todavía</p>
              )}
            </div>
          </div>

          <form
            id="comment-form"
            onSubmit={handleCommentSubmit}
            style={{
              padding: '0.75rem',
              borderTop: '1px solid var(--color-border-light)',
              display: 'flex',
              gap: '0.5rem',
            }}
          >
            <input
              id="comment-input"
              className="input"
              placeholder={user ? 'Escribe un comentario...' : 'Inicia sesión para comentar'}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <button type="submit" className="btn btn--primary btn--sm">
              Enviar
            </button>
          </form>
        </aside>
      </div>

      {showEditor && docMeta && user && (
        <DocumentEditorModal
          pdf={docMeta}
          categoriesList={categories}
          onClose={() => setShowEditor(false)}
          onSave={async (documentId, payload) => {
            const updated = await SmartDB.updateDocument(documentId, user.id, payload);
            if (updated) {
              setDocMeta(updated);
              document.title = `${filterTitle(updated.title)} — Smart Aula`;
            }
            showToast('PDF actualizado');
          }}
        />
      )}

      {showCollectionPicker && docMeta && (
        <CollectionPickerModal pdf={docMeta} onClose={() => setShowCollectionPicker(false)} />
      )}
    </div>
  );
}

export default function ViewerPage() {
  return (
    <Suspense fallback={<div className="empty-state"><p>Cargando visor...</p></div>}>
      <ViewerContent />
    </Suspense>
  );
}
