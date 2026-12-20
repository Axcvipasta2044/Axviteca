'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { PdfGrid } from '@/components/PdfGrid';
import { SmartDB } from '@/lib/supabase';
import {
  buildCategoryList,
  PRIORITY_CATEGORIES,
  type SmartCategory,
  type SmartDocument,
} from '@/lib/pdf-utils';

export default function HomePage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [categories, setCategories] = useState<SmartCategory[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [recentDocs, setRecentDocs] = useState<SmartDocument[]>([]);
  const [popularDocs, setPopularDocs] = useState<SmartDocument[]>([]);
  const [categorySections, setCategorySections] = useState<
    Array<{ name: string; docs: SmartDocument[] }>
  >([]);
  const [loading, setLoading] = useState(true);
  const docsCacheRef = useRef<Record<string, SmartDocument[]>>({});
  const sectionsLoadedRef = useRef(false);

  useEffect(() => {
    SmartDB.getCategories()
      .then((cats) => setCategories(cats))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const cat = activeCategory === 'all' ? undefined : activeCategory;
    const cacheKey = `${cat || 'all'}`;

    async function load() {
      setLoading(true);
      try {
        let docs = docsCacheRef.current[cacheKey];
        if (!docs) {
          docs = await SmartDB.getDocuments({ limit: 36, category: cat });
          docsCacheRef.current[cacheKey] = docs;
        }
        if (cancelled) return;
        setRecentDocs(docs.slice(0, 14));

        if (!popularDocs.length) {
          const pop = await SmartDB.getPopular(14);
          if (!cancelled) setPopularDocs(pop.length ? pop : docs.slice(0, 14));
        }

        if (!cat && !sectionsLoadedRef.current) {
          sectionsLoadedRef.current = true;
          const catsAll = categories.length ? categories : await SmartDB.getCategories();
          const catNames = catsAll
            .map((c) => c.name)
            .filter((n) => n && n.toLowerCase() !== 'todas')
            .slice(0, 6);

          const results = await Promise.all(
            catNames.map(async (catName) => ({
              name: catName,
              docs: await SmartDB.getDocuments({ limit: 3, category: catName }),
            }))
          );
          if (!cancelled) {
            setCategorySections(results.filter((section) => section.docs.length > 0));
          }
        }
      } catch (err) {
        console.error('Error cargando inicio:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory]);

  const allCategoryItems = buildCategoryList(categories);
  const priorityItems = allCategoryItems
    .filter((c) => PRIORITY_CATEGORIES.includes(c.name))
    .sort((a, b) => PRIORITY_CATEGORIES.indexOf(a.name) - PRIORITY_CATEGORIES.indexOf(b.name));

  const viewAllHref = (() => {
    const params = new URLSearchParams({ all: '1' });
    if (activeCategory && activeCategory !== 'all') params.set('category', activeCategory);
    return `/dashboard?${params.toString()}`;
  })();

  const handleSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = search.trim();
    if (q) router.push(`/dashboard?q=${encodeURIComponent(q)}&all=1`);
    else router.push('/dashboard?all=1');
  };

  return (
    <div className="has-bottom-nav" data-page="home">
      <Navbar />

      <main>
        <section className="hero">
          <div className="container">
            <div className="hero__grid">
              <div className="hero__content">
                <span className="hero__badge">Gratis para todos · Acceso abierto</span>
                <h1 className="hero__title">
                  Aprende y comparte.
                  <br />
                  Smart Aula.
                </h1>
                <p className="hero__subtitle">
                  Biblioteca virtual para leer y publicar PDFs sin costo. Explora, busca y estudia desde cualquier dispositivo.
                </p>

                <form className="searchbar searchbar--hero" role="search" onSubmit={handleSearch}>
                  <span className="searchbar__icon" aria-hidden="true">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="11" cy="11" r="7" />
                      <line x1="16.5" y1="16.5" x2="21" y2="21" />
                    </svg>
                  </span>
                  <input
                    type="search"
                    id="hero-search"
                    className="searchbar__input"
                    placeholder="Buscar documentos…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <button
                    type="submit"
                    id="hero-search-btn"
                    className="btn btn--primary"
                    aria-label="Buscar documentos"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <circle cx="11" cy="11" r="7" />
                      <line x1="16.5" y1="16.5" x2="21" y2="21" />
                    </svg>
                  </button>
                </form>

                <div className="hero__actions">
                  <Link href="/dashboard?all=1" className="btn btn--primary btn--lg">
                    Explorar biblioteca
                  </Link>
                </div>
              </div>

              <div className="hero__visual" aria-hidden="true">
                <img src="/assets/illustrations/hero-books.svg" alt="" width={500} height={400} />
              </div>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <h2 className="h2">Categorías</h2>
            <p className="text-secondary mt-md">Todo el contenido es público</p>
            <div id="categories" className="category-grid">
              <div className="category-pills-wrapper">
                {priorityItems.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    className={`category-pill ${cat.key === activeCategory ? 'is-active' : ''}`}
                    onClick={() => setActiveCategory(cat.key)}
                  >
                    <img src={cat.icon} alt={cat.name} className="category-pill__img" />
                    <span>{cat.name}</span>
                  </button>
                ))}
                <Link href="/categories" className="category-pill">
                  + Ver todas
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="section section--tight">
          <div className="container">
            <div className="section-header section-header--editorial">
              <div className="section-heading">
                <img
                  className="section-heading__logo"
                  src="/assets/icons/section-recent.svg"
                  alt=""
                  width={56}
                  height={56}
                  aria-hidden="true"
                />
                <div className="section-heading__copy">
                  <span className="section-kicker">Novedades</span>
                  <h2 className="h2">Recientes</h2>
                  <p className="section-heading__description">
                    Los últimos documentos agregados a la biblioteca
                  </p>
                </div>
              </div>
              <Link href={viewAllHref} id="view-all-link" className="btn btn--ghost btn--sm">
                Ver todos
              </Link>
            </div>
            {loading && !recentDocs.length ? (
              <p className="text-muted text-sm">Cargando documentos...</p>
            ) : (
              <PdfGrid pdfs={recentDocs} />
            )}
          </div>
        </section>

        <section className="section section--tight">
          <div className="container">
            <div className="section-header section-header--editorial">
              <div className="section-heading">
                <img
                  className="section-heading__logo"
                  src="/assets/icons/section-popular.svg"
                  alt=""
                  width={56}
                  height={56}
                  aria-hidden="true"
                />
                <div className="section-heading__copy">
                  <span className="section-kicker">Más consultados</span>
                  <h2 className="h2">Populares</h2>
                  <p className="section-heading__description">Los más leídos por la comunidad</p>
                </div>
              </div>
            </div>
            <PdfGrid pdfs={popularDocs} />
          </div>
        </section>

        {categorySections.length > 0 && (
          <section className="section section--tight">
            <div className="container">
              <div className="section-header section-header--editorial">
                <div className="section-heading">
                  <img
                    className="section-heading__logo"
                    src="/assets/icons/section-categories.svg"
                    alt=""
                    width={56}
                    height={56}
                    aria-hidden="true"
                  />
                  <div className="section-heading__copy">
                    <span className="section-kicker">Biblioteca temática</span>
                    <h2 className="h2">Por categorías</h2>
                    <p className="section-heading__description">Explora documentos agrupados por tema</p>
                  </div>
                </div>
              </div>

              {categorySections.map((section) => (
                <div key={section.name} style={{ marginBottom: '2rem' }}>
                  <div className="section-header">
                    <h3 className="h3">{section.name}</h3>
                    <Link
                      href={`/dashboard?all=1&category=${encodeURIComponent(section.name)}`}
                      className="btn btn--ghost btn--sm"
                    >
                      Ver más
                    </Link>
                  </div>
                  <PdfGrid pdfs={section.docs} />
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="footer">
        <div className="container footer__grid">
          <div className="footer__brand-block">
            <Link href="/" className="footer__brand">
              <span className="navbar__logo">SA</span>
              <span>Smart Aula</span>
            </Link>
            <p className="footer__description">
              Biblioteca abierta para estudiantes que quieren leer, compartir y descubrir PDFs educativos desde cualquier dispositivo.
            </p>
          </div>

          <nav className="footer__group" aria-label="Enlaces rápidos">
            <h2 className="footer__title">Explorar</h2>
            <Link href="/dashboard?all=1" className="footer__link">
              Biblioteca
            </Link>
            <Link href="/categories" className="footer__link">
              Categorías
            </Link>
          </nav>

          <nav className="footer__group" aria-label="Redes sociales">
            <h2 className="footer__title">Redes</h2>
            <a href="https://wa.me/51936997623" target="_blank" rel="noopener noreferrer" className="footer__link">
              WhatsApp
            </a>
            <a href="https://www.tiktok.com/@axcvi_pasta" target="_blank" rel="noopener noreferrer" className="footer__link">
              TikTok
            </a>
            <a
              href="https://www.facebook.com/carlosstip.manuyamaalvarado?locale=es_LA"
              target="_blank"
              rel="noopener noreferrer"
              className="footer__link"
            >
              Facebook
            </a>
          </nav>

          <div className="footer__group">
            <h2 className="footer__title">Plataforma</h2>
            <p className="footer__text">Acceso gratuito</p>
            <p className="footer__text">Lectura en navegador y APK</p>
            <p className="footer__text">Favoritos y progreso</p>
          </div>
          <p className="text-muted text-sm">© 2026 Smart Aula · Biblioteca gratuita</p>
        </div>
        <div className="container footer__bottom">
          <p>&copy; 2026 Smart Aula. Biblioteca gratuita para aprender y compartir.</p>
          <p>Hecho para estudiantes, docentes y comunidades educativas.</p>
        </div>
      </footer>

      <MobileBottomNav />
    </div>
  );
}
