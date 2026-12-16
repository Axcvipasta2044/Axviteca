'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/AdminShell';
import { useApp } from '@/components/AppProvider';
import { SmartAdmin } from '@/lib/admin';
import { categoryIconFor, type SmartCategory } from '@/lib/pdf-utils';

export default function AdminCategoriesPage() {
  const { showToast } = useApp();
  const [categories, setCategories] = useState<SmartCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('/assets/icons/cat-general.svg');

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const list = await SmartAdmin.getCategories();
      setCategories(list);
    } catch {
      showToast('Error al cargar categorías');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setIcon('/assets/icons/cat-general.svg');
    setModalOpen(true);
  };

  const openEdit = (cat: SmartCategory) => {
    setEditingId(cat.id || null);
    setName(cat.name || '');
    setIcon(cat.icon || '/assets/icons/cat-general.svg');
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      showToast('El nombre es obligatorio');
      return;
    }
    try {
      if (editingId) {
        await SmartAdmin.updateCategory(editingId, name.trim(), icon.trim());
        showToast('Categoría actualizada');
      } else {
        await SmartAdmin.createCategory(name.trim(), icon.trim());
        showToast('Categoría creada');
      }
      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar categoría');
    }
  };

  const handleDelete = async (catId?: string) => {
    if (!catId) return;
    if (!window.confirm('¿Estás seguro de que deseas eliminar esta categoría?')) return;
    try {
      await SmartAdmin.deleteCategory(catId);
      showToast('Categoría eliminada');
      await loadCategories();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al eliminar categoría');
    }
  };

  return (
    <AdminShell
      title="Gestión de categorías"
      activePage="categories"
      onRefresh={loadCategories}
      topbarActions={
        <button type="button" className="admin-btn admin-btn--primary" onClick={openCreate}>
          Nueva categoría
        </button>
      }
    >
      {loading ? (
        <div className="admin-empty-state">
          <p>Cargando categorías...</p>
        </div>
      ) : (
        <div className="admin-card">
          <div className="admin-card__header">
            <div>
              <h2 className="admin-card__title">Categorías</h2>
              <p className="admin-card__subtitle">
                {categories.length} categoría{categories.length !== 1 ? 's' : ''}
              </p>
            </div>
          </div>

          <div className="admin-category-grid">
            {!categories.length ? (
              <div className="admin-empty-state" style={{ gridColumn: '1/-1' }}>
                No hay categorías creadas
              </div>
            ) : (
              categories.map((cat) => (
                <div key={cat.id || cat.name} className="admin-category-card">
                  <div className="admin-category-card__icon">
                    <img src={categoryIconFor(cat.name, cat.icon)} alt={cat.name} />
                  </div>
                  <div className="admin-category-card__title">{cat.name}</div>
                  <div className="admin-category-card__actions">
                    <button
                      type="button"
                      className="admin-btn admin-btn--sm admin-btn--secondary"
                      onClick={() => openEdit(cat)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="admin-btn admin-btn--sm admin-btn--danger"
                      onClick={() => handleDelete(cat.id)}
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="admin-modal-overlay" style={{ display: 'flex' }}>
          <div className="admin-modal">
            <div className="admin-modal__header">
              <h2 className="admin-modal__title">
                {editingId ? 'Editar categoría' : 'Nueva categoría'}
              </h2>
              <button type="button" className="admin-modal__close" onClick={() => setModalOpen(false)}>
                ✕
              </button>
            </div>
            <div className="admin-modal__body">
              <div className="admin-form-group">
                <label className="admin-label">Nombre de la categoría</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="Ej: Tecnología"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="admin-form-group">
                <label className="admin-label">Icono (imagen)</label>
                <input
                  type="text"
                  className="admin-input"
                  placeholder="Ej: /assets/icons/cat-tecnologia.svg"
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                />
              </div>
            </div>
            <div className="admin-modal__footer">
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={() => setModalOpen(false)}
              >
                Cancelar
              </button>
              <button type="button" className="admin-btn admin-btn--primary" onClick={handleSave}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
