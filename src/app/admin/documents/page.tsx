'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminShell } from '@/components/AdminShell';
import { useApp } from '@/components/AppProvider';
import { SmartAdmin } from '@/lib/admin';

export default function AdminDocumentsPage() {
  const { showToast } = useApp();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'flagged' | 'moderated'>('all');

  const [moderateDocId, setModerateDocId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [newStatus, setNewStatus] = useState('flagged');

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const list = await SmartAdmin.getDocuments();
      setDocs(list);
    } catch {
      showToast('Error al cargar documentos');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((doc) => {
      const matchesSearch =
        !q ||
        String(doc.title || '').toLowerCase().includes(q) ||
        String(doc.category || '').toLowerCase().includes(q);
      if (filter === 'flagged') return matchesSearch && doc.status === 'flagged';
      if (filter === 'moderated') return matchesSearch && doc.status === 'moderated';
      return matchesSearch;
    });
  }, [docs, search, filter]);

  const handleConfirmModerate = async () => {
    if (!moderateDocId || !reason.trim()) {
      showToast('Debes ingresar una razón');
      return;
    }
    try {
      await SmartAdmin.moderateDocument(moderateDocId, reason.trim(), newStatus);
      showToast('Documento moderado correctamente');
      setModerateDocId(null);
      setReason('');
      await loadDocuments();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al moderar');
    }
  };

  const handleDelete = async (docId: string) => {
    if (!window.confirm('¿Estás seguro de que deseas eliminar este documento?')) return;
    try {
      await SmartAdmin.deleteDocument(docId);
      showToast('Documento eliminado');
      await loadDocuments();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al eliminar');
    }
  };

  const statusLabels: Record<string, string> = {
    published: 'Publicado',
    flagged: 'Marcado',
    moderated: 'Moderado',
    deleted: 'Eliminado',
  };

  return (
    <AdminShell
      title="Gestión de documentos"
      activePage="documents"
      onRefresh={loadDocuments}
      topbarActions={
        <div className="admin-search">
          <input
            type="text"
            className="admin-search__input"
            placeholder="Buscar documento..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      }
    >
      {loading ? (
        <div className="admin-empty-state">
          <p>Cargando documentos...</p>
        </div>
      ) : (
        <>
          <div className="admin-toolbar">
            {(['all', 'flagged', 'moderated'] as const).map((key) => (
              <button
                key={key}
                type="button"
                className={`admin-btn ${filter === key ? 'admin-btn--primary' : 'admin-btn--secondary'}`}
                onClick={() => setFilter(key)}
              >
                {key === 'all' ? 'Todos' : key === 'flagged' ? 'Marcados' : 'Moderados'}
              </button>
            ))}
          </div>

          <div className="admin-card admin-card--table">
            <div className="admin-card__header">
              <div>
                <h2 className="admin-card__title">Documentos</h2>
                <p className="admin-card__subtitle">
                  {filteredDocs.length} documento{filteredDocs.length !== 1 ? 's' : ''}
                </p>
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead className="admin-table__head">
                  <tr>
                    <th className="admin-table__cell">Título</th>
                    <th className="admin-table__cell">Autor</th>
                    <th className="admin-table__cell">Categoría</th>
                    <th className="admin-table__cell">Estado</th>
                    <th className="admin-table__cell">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {!filteredDocs.length ? (
                    <tr className="admin-table__row">
                      <td className="admin-table__data admin-empty-state" colSpan={5}>
                        No se encontraron documentos
                      </td>
                    </tr>
                  ) : (
                    filteredDocs.map((doc) => (
                      <tr
                        key={doc.id}
                        className={`admin-table__row ${doc.status === 'flagged' ? 'is-flagged' : ''}`}
                      >
                        <td className="admin-table__data">
                          <strong>{doc.title}</strong>
                          <span className="admin-user-cell__sub">
                            Creado: {SmartAdmin.formatDate(doc.created_at)}
                          </span>
                        </td>
                        <td className="admin-table__data">
                          {doc.user_id?.username || doc.user_id?.email || 'Anónimo'}
                        </td>
                        <td className="admin-table__data">{doc.category || '-'}</td>
                        <td className="admin-table__data">
                          <span className={`admin-badge ${SmartAdmin.getBadgeClass(doc.status || 'published')}`}>
                            {statusLabels[doc.status || 'published'] || doc.status || 'Publicado'}
                          </span>
                        </td>
                        <td className="admin-table__data">
                          <div className="admin-inline-actions">
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm admin-btn--secondary"
                              onClick={() => {
                                setModerateDocId(doc.id);
                                setReason('');
                                setNewStatus('flagged');
                              }}
                            >
                              Moderar
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm admin-btn--danger"
                              onClick={() => handleDelete(doc.id)}
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {moderateDocId && (
        <div className="admin-modal-overlay" style={{ display: 'flex' }}>
          <div className="admin-modal">
            <div className="admin-modal__header">
              <h2 className="admin-modal__title">Moderar documento</h2>
              <button type="button" className="admin-modal__close" onClick={() => setModerateDocId(null)}>
                ✕
              </button>
            </div>
            <div className="admin-modal__body">
              <div className="admin-form-group">
                <label className="admin-label">Razón de moderación</label>
                <textarea
                  className="admin-textarea"
                  placeholder="Describe por qué se moderará este documento..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
              <div className="admin-form-group">
                <label className="admin-label">Nuevo estado</label>
                <select
                  className="admin-select"
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                >
                  <option value="flagged">Marcado</option>
                  <option value="moderated">Moderado</option>
                  <option value="published">Publicado</option>
                  <option value="deleted">Eliminado</option>
                </select>
              </div>
            </div>
            <div className="admin-modal__footer">
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={() => setModerateDocId(null)}
              >
                Cancelar
              </button>
              <button type="button" className="admin-btn admin-btn--warning" onClick={handleConfirmModerate}>
                Moderar
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
