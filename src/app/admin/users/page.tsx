'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminShell } from '@/components/AdminShell';
import { useApp } from '@/components/AppProvider';
import { SmartAdmin } from '@/lib/admin';
import { initials } from '@/lib/pdf-utils';

export default function AdminUsersPage() {
  const { isSuperAdmin, showToast } = useApp();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'admin' | 'banned'>('all');

  const [roleModalUserId, setRoleModalUserId] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState('user');

  const [banModalUserId, setBanModalUserId] = useState<string | null>(null);
  const [banReason, setBanReason] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await SmartAdmin.getUsers();
      setUsers(list);
    } catch {
      showToast('Error al cargar usuarios');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        !q ||
        String(u.username || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q);
      if (filter === 'admin') return matchesSearch && (u.role === 'admin' || u.role === 'superadmin');
      if (filter === 'banned') return matchesSearch && Boolean(u.is_banned);
      return matchesSearch;
    });
  }, [users, search, filter]);

  const handleConfirmRole = async () => {
    if (!roleModalUserId) return;
    try {
      await SmartAdmin.changeUserRole(roleModalUserId, selectedRole);
      showToast('Rol actualizado correctamente');
      setRoleModalUserId(null);
      await loadUsers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cambiar el rol');
    }
  };

  const handleConfirmBan = async () => {
    if (!banModalUserId || !banReason.trim()) {
      showToast('Debes ingresar una razón');
      return;
    }
    try {
      await SmartAdmin.banUser(banModalUserId, banReason.trim());
      showToast('Usuario baneado correctamente');
      setBanModalUserId(null);
      setBanReason('');
      await loadUsers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al banear usuario');
    }
  };

  const handleUnban = async (userId: string) => {
    try {
      await SmartAdmin.unbanUser(userId);
      showToast('Usuario desbaneado correctamente');
      await loadUsers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al desbanear');
    }
  };

  return (
    <AdminShell
      title="Gestión de usuarios"
      activePage="users"
      onRefresh={loadUsers}
      topbarActions={
        <div className="admin-search">
          <input
            type="text"
            className="admin-search__input"
            placeholder="Buscar usuario por nombre o correo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      }
    >
      {loading ? (
        <div className="admin-empty-state">
          <p>Cargando usuarios...</p>
        </div>
      ) : (
        <>
          <div className="admin-toolbar">
            {(['all', 'admin', 'banned'] as const).map((key) => (
              <button
                key={key}
                type="button"
                className={`admin-btn ${filter === key ? 'admin-btn--primary' : 'admin-btn--secondary'}`}
                onClick={() => setFilter(key)}
              >
                {key === 'all' ? 'Todos' : key === 'admin' ? 'Admins' : 'Baneados'}
              </button>
            ))}
          </div>

          <div className="admin-card admin-card--table">
            <div className="admin-card__header">
              <div>
                <h2 className="admin-card__title">Usuarios registrados</h2>
                <p className="admin-card__subtitle">
                  {filteredUsers.length} usuario{filteredUsers.length !== 1 ? 's' : ''}
                </p>
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead className="admin-table__head">
                  <tr>
                    <th className="admin-table__cell">Usuario</th>
                    <th className="admin-table__cell">Correo</th>
                    <th className="admin-table__cell">Rol</th>
                    <th className="admin-table__cell">Estado</th>
                    <th className="admin-table__cell">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {!filteredUsers.length ? (
                    <tr className="admin-table__row">
                      <td className="admin-table__data admin-empty-state" colSpan={5}>
                        No se encontraron usuarios
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const displayName = u.username || u.email || 'Usuario';
                      return (
                        <tr key={u.id} className={`admin-table__row ${u.is_banned ? 'is-banned' : ''}`}>
                          <td className="admin-table__data">
                            <div className="admin-user-cell">
                              <div className="admin-user-cell__avatar">
                                {u.avatar ? <img src={u.avatar} alt={displayName} /> : initials(displayName)}
                              </div>
                              <div className="admin-user-cell__meta">
                                <div className="admin-user-cell__name">{displayName}</div>
                                <span className="admin-user-cell__sub">{u.email || '-'}</span>
                              </div>
                            </div>
                          </td>
                          <td className="admin-table__data">{u.email || '-'}</td>
                          <td className="admin-table__data">
                            <span className={`admin-badge ${SmartAdmin.getBadgeClass(u.role || 'user')}`}>
                              {u.role === 'superadmin'
                                ? 'Superadmin'
                                : u.role === 'admin'
                                  ? 'Admin'
                                  : 'Usuario'}
                            </span>
                          </td>
                          <td className="admin-table__data">
                            {u.is_banned ? (
                              <span className="admin-badge admin-badge--danger">Baneado</span>
                            ) : (
                              <span className="admin-badge admin-badge--success">Activo</span>
                            )}
                          </td>
                          <td className="admin-table__data">
                            <div className="admin-inline-actions">
                              {isSuperAdmin && (
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--sm admin-btn--secondary"
                                  onClick={() => {
                                    setRoleModalUserId(u.id);
                                    setSelectedRole(u.role || 'user');
                                  }}
                                >
                                  Rol
                                </button>
                              )}
                              {!u.is_banned ? (
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--sm admin-btn--warning"
                                  onClick={() => {
                                    setBanModalUserId(u.id);
                                    setBanReason('');
                                  }}
                                >
                                  Ban
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="admin-btn admin-btn--sm admin-btn--success"
                                  onClick={() => handleUnban(u.id)}
                                >
                                  Desban
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {roleModalUserId && (
        <div className="admin-modal-overlay" style={{ display: 'flex' }}>
          <div className="admin-modal">
            <div className="admin-modal__header">
              <h2 className="admin-modal__title">Cambiar rol</h2>
              <button type="button" className="admin-modal__close" onClick={() => setRoleModalUserId(null)}>
                ✕
              </button>
            </div>
            <div className="admin-modal__body">
              <div className="admin-form-group">
                <label className="admin-label">Nuevo rol</label>
                <select
                  className="admin-select"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                >
                  <option value="user">Usuario normal</option>
                  <option value="admin">Admin</option>
                  <option value="superadmin">Superadmin</option>
                </select>
              </div>
            </div>
            <div className="admin-modal__footer">
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={() => setRoleModalUserId(null)}
              >
                Cancelar
              </button>
              <button type="button" className="admin-btn admin-btn--primary" onClick={handleConfirmRole}>
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {banModalUserId && (
        <div className="admin-modal-overlay" style={{ display: 'flex' }}>
          <div className="admin-modal">
            <div className="admin-modal__header">
              <h2 className="admin-modal__title">Banear usuario</h2>
              <button type="button" className="admin-modal__close" onClick={() => setBanModalUserId(null)}>
                ✕
              </button>
            </div>
            <div className="admin-modal__body">
              <div className="admin-form-group">
                <label className="admin-label">Razón del ban</label>
                <textarea
                  className="admin-textarea"
                  placeholder="Describe por qué este usuario está siendo baneado..."
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                />
              </div>
            </div>
            <div className="admin-modal__footer">
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={() => setBanModalUserId(null)}
              >
                Cancelar
              </button>
              <button type="button" className="admin-btn admin-btn--danger" onClick={handleConfirmBan}>
                Banear usuario
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
