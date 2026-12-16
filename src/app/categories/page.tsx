'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/Navbar';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { SmartDB } from '@/lib/supabase';
import { buildCategoryList, categoryUrl, type SmartCategory } from '@/lib/pdf-utils';

export default function CategoriesPage() {
  const [categories, setCategories] = useState<SmartCategory[]>([]);

  useEffect(() => {
    SmartDB.getCategories()
      .then((list) => setCategories(list))
      .catch(() => setCategories([]));
  }, []);

  const items = buildCategoryList(categories);

  return (
    <div className="has-bottom-nav" data-page="categories">
      <Navbar />
      <main>
        <section className="section section--categories">
          <div className="container">
            <div className="category-section__header">
              <span className="section-kicker">Categorías</span>
              <h1 className="h2">Explora por tema</h1>
            </div>
            <div id="category-directory" className="category-directory">
              <div className="category-cards-wrapper">
                {items.map((cat) => (
                  <Link
                    key={cat.key}
                    href={categoryUrl(cat.key)}
                    className="category-card"
                    data-category={cat.key}
                  >
                    <span className="category-card__media">
                      <img src={cat.icon} alt="" className="category-card__icon" />
                    </span>
                    <span className="category-card__title">{cat.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
      <MobileBottomNav />
    </div>
  );
}
