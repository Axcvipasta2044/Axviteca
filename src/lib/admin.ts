import { SmartDB } from './supabase';

export const SmartAdmin = {
  async loadStats() {
    const { data, error } = await SmartDB.getClient().from('admin_stats').select('*').single();
    if (error) throw error;
    return data;
  },

  async getUsers(role?: string) {
    let query = SmartDB.getClient().from('users').select('*');
    if (role) query = query.eq('role', role);
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async changeUserRole(userId: string, newRole: string) {
    const { error } = await SmartDB.getClient().rpc('grant_admin_role', {
      target_user_id: userId,
      new_role: newRole,
    });
    if (error) throw error;
    return true;
  },

  async banUser(userId: string, reason: string) {
    const { error } = await SmartDB.getClient().rpc('ban_user', {
      target_user_id: userId,
      reason,
    });
    if (error) throw error;
    return true;
  },

  async unbanUser(userId: string) {
    const { error } = await SmartDB.getClient().rpc('unban_user', {
      target_user_id: userId,
    });
    if (error) throw error;
    return true;
  },

  async getDocuments(status?: string) {
    let query = SmartDB.getClient().from('documents').select('*, user_id(*), flagged_by(*)');
    if (status) query = query.eq('status', status);
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async moderateDocument(docId: string, reason: string, newStatus: string) {
    const { error } = await SmartDB.getClient().rpc('moderate_document', {
      doc_id: docId,
      flag_reason: reason,
      new_status: newStatus,
    });
    if (error) throw error;
    return true;
  },

  async deleteDocument(docId: string) {
    const doc = await SmartDB.getDocument(docId);
    if (!doc) throw new Error('Documento no encontrado');
    if (doc.filePath) {
      await SmartDB.getClient().storage.from('pdfs').remove([doc.filePath]);
    }
    const { error } = await SmartDB.getClient().from('documents').delete().eq('id', docId);
    if (error) throw error;
    return true;
  },

  async getAuditLogs(limit = 50) {
    const { data, error } = await SmartDB.getClient()
      .from('audit_logs')
      .select('*, admin_id(*), target_user_id(*)')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data || [];
  },

  async getCategories() {
    return SmartDB.getCategories();
  },

  async createCategory(name: string, icon: string) {
    const { data, error } = await SmartDB.getClient()
      .from('categories')
      .insert({ name, icon })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async updateCategory(catId: string, name: string, icon: string) {
    const { data, error } = await SmartDB.getClient()
      .from('categories')
      .update({ name, icon })
      .eq('id', catId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteCategory(catId: string) {
    const { error } = await SmartDB.getClient().from('categories').delete().eq('id', catId);
    if (error) throw error;
    return true;
  },

  formatDate(dateString?: string) {
    if (!dateString) return '—';
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  },

  getBadgeClass(status: string) {
    const badgeMap: Record<string, string> = {
      published: 'admin-badge--success',
      flagged: 'admin-badge--warning',
      moderated: 'admin-badge--danger',
      deleted: 'admin-badge--secondary',
      pending: 'admin-badge--warning',
      resolved: 'admin-badge--success',
      rejected: 'admin-badge--secondary',
      admin: 'admin-badge--primary',
      superadmin: 'admin-badge--danger',
      user: 'admin-badge--secondary',
    };
    return badgeMap[status] || 'admin-badge--secondary';
  },
};
