'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AdminShell } from '@/components/AdminShell';
import { useApp } from '@/components/AppProvider';
import { SmartAdmin } from '@/lib/admin';
import { initials } from '@/lib/pdf-utils';

export default function AdminDashboardPage() {
  const { showToast } = useApp();
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [stats, setStats] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [admins, setAdmins] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [s, adminUsers, superAdmins, logs] = await Promise.all([
        SmartAdmin.loadStats().catch(() => null),
        SmartAdmin.getUsers('admin').catch(() => []),
        SmartAdmin.getUsers('superadmin').catch(() => []),
        SmartAdmin.getAuditLogs(10).catch(() => []),
      ]);
      setStats(s);
      setAdmins([...adminUsers, ...superAdmins]);
      setAuditLogs(logs);
    } catch {
      showToast('Error al cargar el dashboard');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const actionLabels: Record<string, string> = {
    created: 'Creado',
    updated: 'Actualizado',
    deleted: 'Eliminado',
    banned: 'Baneado',
    role_changed: 'Rol cambiado',
    moderated: 'Moderado',
  };

  return (
    <AdminShell title="Dashboard" activePage="dashboard" onRefresh={loadDashboard}>
      {loading ? (
        <div className="admin-empty-state">
          <p>Cargando dashboard...</p>
        </div>
      ) : (
        <>
          <div className="admin-stats">
            <div className="admin-stat-card">
              <div className="admin-stat-card__label">Total Usuarios</div>
              <div className="admin-stat-card__value">{stats?.total_users || 0}</div>
              <div className="admin-stat-card__change admin-stat-card__change--positive">Registrados</div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-card__label">Usuarios Baneados</div>
              <div className="admin-stat-card__value">{stats?.banned_users || 0}</div>
              <div className="admin-stat-card__change admin-stat-card__change--negative">Requiere atención</div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-card__label">Total Documentos</div>
              <div className="admin-stat-card__value">{stats?.total_documents || 0}</div>
              <div className="admin-stat-card__change admin-stat-card__change--positive">Biblioteca</div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-card__label">Documentos Marcados</div>
              <div className="admin-stat-card__value">{stats?.flagged_documents || 0}</div>
              <div className="admin-stat-card__change admin-stat-card__change--negative">Moderación</div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-card__label">Total Comentarios</div>
              <div className="admin-stat-card__value">{stats?.total_comments || 0}</div>
              <div className="admin-stat-card__change admin-stat-card__change--positive">Comunidad</div>
            </div>
            <div className="admin-stat-card">
              <div className="admin-stat-card__label">Reportes Pendientes</div>
              <div className="admin-stat-card__value">{stats?.pending_reports || 0}</div>
              <div className="admin-stat-card__change admin-stat-card__change--warning">Revisar</div>
            </div>
          </div>

          <div className="admin-card" style={{ marginBottom: '24px' }}>
            <div className="admin-card__header">
              <div>
                <h2 className="admin-card__title">Equipo de Administración</h2>
                <p className="admin-card__subtitle">Admins y superadmins activos</p>
              </div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#3b82f6' }}>
                {stats?.admin_count ?? admins.length}
              </div>
            </div>

            <div className="admin-dashboard-team">
              {!admins.length ? (
                <p className="admin-empty-state" style={{ gridColumn: '1/-1' }}>
                  No hay admins
                </p>
              ) : (
                admins.map((admin) => (
                  <div key={admin.id} className="admin-team-member">
                    <div className="admin-team-member__avatar">
                      {admin.avatar ? (
                        <img src={admin.avatar} alt={admin.username || admin.email} />
                      ) : (
                        initials(admin.username || admin.email)
                      )}
                    </div>
                    <div className="admin-team-member__name">{admin.username || admin.email}</div>
                    <span className={`admin-badge ${SmartAdmin.getBadgeClass(admin.role)}`}>
                      {admin.role === 'superadmin' ? 'Super' : 'Admin'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="admin-card admin-card--table">
            <div className="admin-card__header">
              <div>
                <h2 className="admin-card__title">Actividad Reciente</h2>
                <p className="admin-card__subtitle">Últimas acciones del equipo admin</p>
              </div>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead className="admin-table__head">
                  <tr>
                    <th className="admin-table__cell">Acción</th>
                    <th className="admin-table__cell">Admin</th>
                    <th className="admin-table__cell">Objetivo</th>
                    <th className="admin-table__cell">Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {!auditLogs.length ? (
                    <tr className="admin-table__row">
                      <td className="admin-table__data admin-empty-state" colSpan={4}>
                        Sin actividad reciente
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="admin-table__row">
                        <td className="admin-table__data">{actionLabels[log.action] || log.action}</td>
                        <td className="admin-table__data">{log.admin_id?.username || 'Sistema'}</td>
                        <td className="admin-table__data">{log.target_type}</td>
                        <td className="admin-table__data">{SmartAdmin.formatDate(log.created_at)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </AdminShell>
  );
}
