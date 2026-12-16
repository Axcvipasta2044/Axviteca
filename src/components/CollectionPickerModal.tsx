'use client';

import React, { useEffect, useState } from 'react';
import { SmartDB } from '@/lib/supabase';
import { filterTitle, type SmartCollection, type SmartDocument } from '@/lib/pdf-utils';
import { useApp } from './AppProvider';

interface CollectionPickerModalProps {
  pdf: Pick<SmartDocument, 'id' | 'title'>;
  onClose: () => void;
}

export function CollectionPickerModal({ pdf, onClose }: CollectionPickerModalProps) {
  const { user, showToast } = useApp();
  const [collections, setCollections] = useState<SmartCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    SmartDB.getCollections(user.id)
      .then((list) => setCollections(list))
      .catch(() => setCollections([]))
      .finally(() => setLoading(false));
  }, [user]);

  const handleAdd = async (collectionId: string) => {
    setSaving(true);
    try {
      await SmartDB.addDocumentToCollection(collectionId, pdf.id);
      showToast('Agregado a la colección');
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo agregar');
      setSaving(false);
    }
  };

  const handleCreateAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newName.trim()) return;
    setSaving(true);
    try {
      const created = await SmartDB.createCollection(user.id, { name: newName.trim() });
      await SmartDB.addDocumentToCollection(created.id, pdf.id);
      showToast('Colección creada y documento agregado');
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo crear la colección');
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
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="collection-picker-title">
        <div className="collection-picker">
          <div className="modal__header">
            <div>
              <h2 id="collection-picker-title" className="h3">
                Agregar a colección
              </h2>
              <p className="text-muted text-sm">{filterTitle(pdf.title)}</p>
            </div>
            <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Cerrar">
              ✕
            </button>
          </div>
          <div className="collection-picker__body">
            <div className="collection-picker__list">
              {loading ? (
                <p className="text-muted text-sm">Cargando colecciones...</p>
              ) : !collections.length ? (
                <p className="text-muted text-sm">Aún no tienes colecciones. Crea una abajo.</p>
              ) : (
                collections.map((collection) => (
                  <button
                    key={collection.id}
                    type="button"
                    className="collection-picker__item"
                    disabled={saving}
                    onClick={() => handleAdd(collection.id)}
                  >
                    <span>
                      <strong>{collection.name}</strong>
                      <small>{collection.is_public ? 'Compartida' : 'Privada'}</small>
                    </span>
                    <span>Agregar</span>
                  </button>
                ))
              )}
            </div>

            <form className="collection-create-form" onSubmit={handleCreateAndAdd}>
              <div className="input-group">
                <label className="input-label" htmlFor="picker-collection-name">
                  Nueva colección
                </label>
                <input
                  id="picker-collection-name"
                  className="input"
                  placeholder="Nombre de la colección"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn--primary btn--sm" disabled={saving || !newName.trim()}>
                Crear y agregar
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
