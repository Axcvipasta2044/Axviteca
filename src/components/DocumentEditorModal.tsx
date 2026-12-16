'use client';

import React, { useState } from 'react';
import {
  containsForbiddenTitle,
  DEFAULT_CATEGORIES,
  getDocumentCategories,
  type SmartCategory,
  type SmartDocument,
} from '@/lib/pdf-utils';
import { useApp } from './AppProvider';

interface DocumentEditorModalProps {
  pdf: SmartDocument;
  categoriesList: SmartCategory[];
  onSave: (
    documentId: string,
    payload: {
      title: string;
      category: string;
      categories: string[];
      description: string;
      is_public: boolean;
    }
  ) => Promise<void>;
  onClose: () => void;
}

export function DocumentEditorModal({ pdf, categoriesList, onSave, onClose }: DocumentEditorModalProps) {
  const { showToast } = useApp();
  const initialCategories = getDocumentCategories(pdf);

  const [title, setTitle] = useState(pdf.title || '');
  const [description, setDescription] = useState(pdf.description || '');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(initialCategories);
  const [isPublic, setIsPublic] = useState(pdf.isPublic !== false);
  const [showAllCats, setShowAllCats] = useState(false);
  const [saving, setSaving] = useState(false);

  const allCategoryNames = Array.from(
    new Set([
      ...(categoriesList.length ? categoriesList.map((c) => c.name) : DEFAULT_CATEGORIES),
      ...initialCategories,
    ])
  ).filter((name) => name && name.toLowerCase() !== 'todas');

  const visibleCategories = showAllCats ? allCategoryNames : allCategoryNames.slice(0, 8);

  const toggleCategory = (name: string) => {
    setSelectedCategories((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    if (containsForbiddenTitle(cleanTitle)) {
      showToast('Esas palabras están prohibidas en el título');
      return;
    }

    const finalCategories = selectedCategories.length
      ? selectedCategories
      : [pdf.category || 'General'];

    setSaving(true);
    try {
      await onSave(pdf.id, {
        title: cleanTitle,
        category: finalCategories[0] || 'General',
        categories: finalCategories,
        description: description.trim(),
        is_public: isPublic,
      });
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo guardar');
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="document-editor-title">
        <form className="document-editor" onSubmit={handleSubmit}>
          <div className="modal__header">
            <h2 id="document-editor-title" className="h3">
              Editar PDF
            </h2>
            <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Cerrar">
              ✕
            </button>
          </div>

          <div className="input-group">
            <label className="input-label" htmlFor="doc-edit-title">
              Título
            </label>
            <input
              id="doc-edit-title"
              className="input"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="input-group">
            <label className="input-label">Categorías</label>
            <div className="category-pills-wrapper" style={{ flexWrap: 'wrap', marginBottom: '0.5rem' }}>
              {visibleCategories.map((name) => {
                const active = selectedCategories.includes(name);
                return (
                  <button
                    key={name}
                    type="button"
                    className={`category-pill ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => toggleCategory(name)}
                  >
                    {name}
                  </button>
                );
              })}
              {allCategoryNames.length > 8 && (
                <button
                  type="button"
                  className="category-pill"
                  onClick={() => setShowAllCats((prev) => !prev)}
                >
                  {showAllCats ? 'Ver menos' : '+ Ver todas'}
                </button>
              )}
            </div>
            <p className="text-muted text-sm">Puedes elegir una o varias categorías.</p>
          </div>

          <div className="input-group">
            <label className="input-label" htmlFor="doc-edit-description">
              Descripción
            </label>
            <textarea
              id="doc-edit-description"
              className="input"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="input-group">
            <label className="input-label">Visibilidad</label>
            <label className="toggle">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
              />
              <span className="toggle__slider" />
              <span className="toggle__label">{isPublic ? 'Público' : 'Privado'}</span>
            </label>
          </div>

          <div className="modal__actions">
            <button type="button" className="btn btn--secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
