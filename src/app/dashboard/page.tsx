'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { PdfGrid } from '@/components/PdfGrid';
import { useApp } from '@/components/AppProvider';
import { SmartDB } from '@/lib/supabase';
import { filterTitle, type SmartDocument } from '@/lib/pdf-utils';

const PER_PAGE_DESKTOP = 21;
const PER_PAGE_MOBILE = 20;

function pageNumbersFor(total: number, current: number): Array<number | '…'> {
  const pages: Array<number | '…'> = [];
  for (let p = 1; p <= total; p += 1) {
    const isFirst = p === 1;
    const isLast = p === total;
    const inWindow = Math.abs(p - current) <= 1;
    if (isFirst || isLast || inWindow) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== '…') {
      pages.push('…');
    }
  }
  return pages;
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, showToast } = useApp();

  const initialQuery = searchParams.get('q') || '';
  const showAll = searchParams.get('all') === '1';
  const category = searchParams.get('category') || 'all';

  const [search, setSearch] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQuery);
  const [docs, setDocs] = useState<SmartDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, favorites: 0, uploaded: 0 });
  const [continueItems, setContinueItems] = useState<
    Array<{ id: string; title: string; progress: number }>
  >([]);
  const [isMobile, setIsMobile] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSearch(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 719px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [fetchedDocs, fetchedStats] = await Promise.all([
          SmartDB.getDocuments({
            limit: showAll ? 1000 : 8,
            category: category === 'all' ? undefined : category,
            search: debouncedSearch || undefined,
          }),
          SmartDB.getStats(user?.id),
        ]);
        if (cancelled) return;
        setDocs(fetchedDocs);
        setStats(fetchedStats);
        setCurrentPage(1);

        if (user) {
          const readingMap = await SmartDB.getReadingProgress(user.id);
          if (!cancelled) {
            setContinueItems(
              Object.entries(readingMap).map(([docId, info]) => ({
                id: docId,
                title: info.doc?.title || 'Documento',
                progress: info.progress || 0,
              }))
            );
          }
        } else {
          setContinueItems([]);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Error al cargar biblioteca');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [showAll, category, debouncedSearch, user, showToast]);

  const pageSize = isMobile ? PER_PAGE_MOBILE : PER_PAGE_DESKTOP;
  const totalPages = Math.max(Math.ceil(docs.length / pageSize), 1);

  const visibleDocs = useMemo(() => {
    if (!showAll) return docs;
    const start = (currentPage - 1) * pageSize;
    return docs.slice(start, start + pageSize);
  }, [docs, showAll, currentPage, pageSize]);

  const categoryLabel = category && category !== 'all' ? ` de ${category}` : '';
  const headingText = showAll
    ? `Todos los documentos${categoryLabel}`
    : `Recientes${categoryLabel}`;

  const displayName =
    profile?.username || user?.user_metadata?.username || user?.email?.split('@')[0] || '';

  return (
    <AppShell
      title="Biblioteca pública"
      pageKey="dashboard"
      topbarRight={
        <>
          <div className="searchbar topbar-search">
            <input
              type="search"
              id="dash-search"
              className="searchbar__input"
              placeholder="Buscar PDFs…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Link href="/upload" className="btn btn--primary btn--sm">
            + Subir
          </Link>
        </>
      }
    >
      <p id="dash-welcome" className="library-intro text-secondary mb-xl">
        {user ? (
          displayName ? (
            `¡Bienvenido, ${displayName}! Disfruta de los PDFs.`
          ) : (
            '¡Bienvenido! Disfruta de los PDFs.'
          )
        ) : (
          <>
            Acceso gratuito para todos.{' '}
            <Link href="/login" className="link">
              Inicia sesión
            </Link>{' '}
            para subir y guardar favoritos.
          </>
        )}
      </p>

      <div className="library-stats stats-row">
        <div className="stat-card">
          <div className="stat-card__value">{stats.total}</div>
          <div className="stat-card__label">Documentos</div>
        </div>
        <div className="stat-card">
          <div className="stat-card__value">{user ? stats.favorites : '—'}</div>
          <div className="stat-card__label">Tus guardados</div>
        </div>
        <div className="stat-card">
          <div className="stat-card__value">{user ? stats.uploaded : '—'}</div>
          <div className="stat-card__label">Tus subidas</div>
        </div>
      </div>

      <section className="library-reading-progress mb-xl">
        <h2 className="h3 mb-xl">Continuar leyendo</h2>
        {!user ? (
          <p className="text-muted text-sm">
            <Link href="/login" className="link">
              Inicia sesión
            </Link>{' '}
            para ver tu progreso de lectura.
          </p>
        ) : !continueItems.length ? (
          <p className="text-muted text-sm">Sin lecturas en progreso</p>
        ) : (
          <div className="continue-row">
            {continueItems.map((item) => (
              <div
                key={item.id}
                className="continue-item"
                tabIndex={0}
                onClick={() => router.push(`/viewer?id=${encodeURIComponent(item.id)}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') router.push(`/viewer?id=${encodeURIComponent(item.id)}`);
                }}
              >
                <div className="continue-item__thumb">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="32"
                    height="32"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                </div>
                <div className="continue-item__info">
                  <strong className="text-sm">{filterTitle(item.title)}</strong>
                  <span className="text-muted text-sm">{item.progress}%</span>
                  <div className="continue-item__progress">
                    <div
                      className="continue-item__progress-bar"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mb-xl" ref={gridContainerRef}>
        <div className="section-header" style={{ marginBottom: '1rem' }}>
          <h2 className="h3">{headingText}</h2>
          {category !== 'all' && (
            <Link href="/dashboard?all=1" className="btn btn--ghost btn--sm">
              Ver todas las categorías
            </Link>
          )}
        </div>

        {loading ? (
          <p className="text-muted text-sm">Cargando documentos...</p>
        ) : (
          <PdfGrid
            pdfs={visibleDocs}
            gridClass={`pdf-grid--library${showAll ? ' pdf-grid--paged' : ''}`}
          />
        )}
      </section>

      {showAll && totalPages > 1 && (
        <nav className="pagination" aria-label="Paginación de documentos">
          <button
            type="button"
            className={`pagination__page pagination__page--prev ${currentPage === 1 ? 'is-disabled' : ''}`}
            disabled={currentPage === 1}
            aria-label="Página anterior"
            onClick={() => {
              setCurrentPage((p) => Math.max(1, p - 1));
              gridContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            ‹
          </button>

          {pageNumbersFor(totalPages, currentPage).map((p, idx) =>
            p === '…' ? (
              <span key={`ellipsis-${idx}`} className="pagination__ellipsis" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                className={`pagination__page ${p === currentPage ? 'is-active' : ''}`}
                aria-current={p === currentPage ? 'page' : undefined}
                aria-label={`Página ${p}`}
                onClick={() => {
                  setCurrentPage(p);
                  gridContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                {p}
              </button>
            )
          )}

          <button
            type="button"
            className={`pagination__page pagination__page--next ${currentPage === totalPages ? 'is-disabled' : ''}`}
            disabled={currentPage === totalPages}
            aria-label="Página siguiente"
            onClick={() => {
              setCurrentPage((p) => Math.min(totalPages, p + 1));
              gridContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            ›
          </button>
        </nav>
      )}
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="empty-state"><p>Cargando biblioteca...</p></div>}>
      <DashboardContent />
    </Suspense>
  );
}
