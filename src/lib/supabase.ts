import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { SmartCategory, SmartCollection, SmartDocument, SmartProfile } from './pdf-utils';

const DEFAULT_SUPABASE_URL = 'https://sxshywgkhwhyhiaebrut.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_GrfuTGyFpGfIQNKO-KVKdg_87RFv3Yk';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;

let browserClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!browserClient) {
    browserClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
      },
    });
  }
  return browserClient;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('Project'));
}

function normalizeDocumentCategories(row: Record<string, unknown> | null | undefined): string[] {
  const rawCategories = row?.categories;
  const rawCategory = row?.category;
  const source =
    Array.isArray(rawCategories) && rawCategories.length
      ? rawCategories
      : rawCategory
        ? [rawCategory]
        : ['General'];
  const seen = new Set<string>();
  const categories = source
    .map((value) => String(value || '').trim())
    .filter(Boolean)
    .filter((value) => {
      const key = value.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return categories.length ? categories : ['General'];
}

function documentMatchesCategory(row: Record<string, unknown>, selectedCategory?: string): boolean {
  if (!selectedCategory || selectedCategory === 'all') return true;
  return normalizeDocumentCategories(row).some((value) => value === selectedCategory);
}

function documentMatchesSearch(row: Record<string, unknown>, search?: string): boolean {
  if (!search) return true;
  const term = search.replace(/[%_]/g, '').trim().toLowerCase();
  if (!term) return true;
  const searchable = [
    String(row?.title || ''),
    String(row?.description || ''),
    String(row?.category || ''),
    ...normalizeDocumentCategories(row),
  ]
    .join(' ')
    .toLowerCase();
  return searchable.includes(term);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDocument(row: any, authorName?: string): SmartDocument | null {
  if (!row) return null;
  const categories = normalizeDocumentCategories(row);
  return {
    id: row.id,
    title: row.title,
    file_url: row.file_url,
    filePath: row.file_path || '',
    description: row.description || '',
    author: authorName || 'Anónimo',
    category: row.category || categories[0] || 'General',
    categories,
    url: row.file_url,
    userId: row.user_id,
    views: row.views || 0,
    downloads: row.downloads || 0,
    likes_count: row.likes_count || 0,
    isPublic: row.is_public !== false,
    createdAt: row.created_at ? String(row.created_at).slice(0, 10) : '',
    updatedAt: row.updated_at ? String(row.updated_at).slice(0, 10) : '',
    popular: (row.views || 0) >= 10,
    recent: true,
  };
}

export function canAccessDocument(doc: SmartDocument | null, userId?: string | null): boolean {
  if (!doc) return false;
  if (doc.isPublic !== false) return true;
  return Boolean(userId && doc.userId === userId);
}

async function getAuthorName(userId?: string): Promise<string> {
  if (!userId) return 'Anónimo';
  const { data } = await getSupabaseClient().from('users').select('username').eq('id', userId).maybeSingle();
  return data?.username || 'Anónimo';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function enrichDocuments(rows: any[] | null): Promise<SmartDocument[]> {
  if (!rows?.length) return [];
  const userIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))];
  const namesMap: Record<string, string> = {};

  if (userIds.length) {
    const { data: users } = await getSupabaseClient().from('users').select('id, username').in('id', userIds);
    (users || []).forEach((u) => {
      if (u.id) namesMap[u.id] = u.username || 'Anónimo';
    });
  }

  return rows
    .map((row) => mapDocument(row, namesMap[row.user_id] || 'Anónimo'))
    .filter((doc): doc is SmartDocument => Boolean(doc));
}

function storagePathFromUrl(url?: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    const marker = '/storage/v1/object/public/pdfs/';
    const index = parsed.pathname.indexOf(marker);
    if (index === -1) return '';
    return decodeURIComponent(parsed.pathname.slice(index + marker.length));
  } catch {
    return '';
  }
}

function avatarStoragePathFromUrl(url?: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    const marker = '/storage/v1/object/public/avatars/';
    const index = parsed.pathname.indexOf(marker);
    if (index === -1) return '';
    return decodeURIComponent(parsed.pathname.slice(index + marker.length));
  } catch {
    return '';
  }
}

export const SmartDB = {
  getClient: getSupabaseClient,
  isReady: isSupabaseConfigured,
  canAccessDocument,

  async ensureUserProfile(user: User | null): Promise<SmartProfile | null> {
    if (!user?.id) return null;
    const existing = await SmartDB.getProfile(user.id);
    if (existing) return existing;

    const row = {
      id: user.id,
      email: user.email,
      username:
        user.user_metadata?.username ||
        user.user_metadata?.full_name ||
        user.email?.split('@')[0] ||
        'Usuario',
      avatar: user.user_metadata?.avatar_url || null,
      bio: '',
    };

    const { data, error } = await getSupabaseClient()
      .from('users')
      .upsert(row, { onConflict: 'id' })
      .select()
      .single();
    if (error) {
      const { data: d2, error: e2 } = await getSupabaseClient().from('users').insert(row).select().single();
      if (e2) throw new Error(e2.message || 'No se pudo crear el perfil. Ejecuta sql/fix-rls.sql en Supabase.');
      return d2 as SmartProfile;
    }
    return data as SmartProfile;
  },

  async getProfile(userId?: string | null): Promise<SmartProfile | null> {
    if (!userId) return null;
    const { data, error } = await getSupabaseClient().from('users').select('*').eq('id', userId).maybeSingle();
    if (error) throw error;
    return (data as SmartProfile) || null;
  },

  async updateProfile(
    userId: string,
    { username, bio, avatar }: { username?: string; bio?: string; avatar?: string | null } = {}
  ): Promise<SmartProfile> {
    const payload: Record<string, unknown> = {};
    if (typeof username !== 'undefined') payload.username = username;
    if (typeof bio !== 'undefined') payload.bio = bio;
    if (typeof avatar !== 'undefined') payload.avatar = avatar;
    const { data, error } = await getSupabaseClient()
      .from('users')
      .update(payload)
      .eq('id', userId)
      .select()
      .single();
    if (error) throw error;
    return data as SmartProfile;
  },

  async getCategories(): Promise<SmartCategory[]> {
    const { data, error } = await getSupabaseClient().from('categories').select('*').order('name');
    if (error) throw error;
    return (data as SmartCategory[]) || [];
  },

  async getDocuments({
    limit = 50,
    category,
    search,
  }: { limit?: number; category?: string; search?: string } = {}): Promise<SmartDocument[]> {
    const fetchLimit =
      category && category !== 'all'
        ? Math.max(limit * 6, 120)
        : search
          ? Math.max(limit * 4, 120)
          : limit;
    const { data, error } = await getSupabaseClient()
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(fetchLimit);
    if (error) throw error;
    const filtered = (data || [])
      .filter((row) => documentMatchesCategory(row, category))
      .filter((row) => documentMatchesSearch(row, search))
      .slice(0, limit);
    return enrichDocuments(filtered);
  },

  async getRecent(limit = 8): Promise<SmartDocument[]> {
    return SmartDB.getDocuments({ limit });
  },

  async getPopular(limit = 8): Promise<SmartDocument[]> {
    const { data, error } = await getSupabaseClient()
      .from('documents')
      .select('*')
      .order('views', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return enrichDocuments(data);
  },

  async getDocument(id: string): Promise<SmartDocument | null> {
    if (!id) return null;
    const { data, error } = await getSupabaseClient().from('documents').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return mapDocument(data, await getAuthorName(data.user_id));
  },

  async getDocumentAccessUrl(
    doc: SmartDocument,
    userId?: string | null,
    { expiresIn = 60, download = false } = {}
  ): Promise<string> {
    if (!doc) throw new Error('Documento no disponible');
    if (!canAccessDocument(doc, userId)) {
      throw new Error('No tienes permiso para abrir este archivo');
    }

    if (!doc.filePath) {
      if (doc.isPublic !== false && doc.file_url) return doc.file_url;
      throw new Error('Ruta del archivo no disponible');
    }

    if (doc.isPublic !== false) {
      const { data } = getSupabaseClient().storage.from('pdfs').getPublicUrl(doc.filePath);
      return data?.publicUrl || doc.file_url || '';
    }

    const { data, error } = await getSupabaseClient()
      .storage.from('pdfs')
      .createSignedUrl(
        doc.filePath,
        expiresIn,
        download ? { download: `${doc.title || 'documento'}.pdf` } : undefined
      );
    if (error) throw new Error(error.message || 'No se pudo generar acceso temporal al PDF');
    return data?.signedUrl || '';
  },

  async getUserDocuments(userId: string): Promise<SmartDocument[]> {
    if (!userId) return [];
    const { data, error } = await getSupabaseClient()
      .from('documents')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return enrichDocuments(data);
  },

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async insertDocument(meta: Record<string, any>) {
    const categories = normalizeDocumentCategories(meta);
    const payload = {
      ...meta,
      category: meta.category || categories[0] || 'General',
      categories,
    };
    const { data, error } = await getSupabaseClient().from('documents').insert(payload).select().single();
    if (error) {
      if (error.message?.includes('row-level security') || error.code === '42501') {
        throw new Error('Error de permisos al guardar. Ejecuta sql/fix-rls.sql en Supabase e inicia sesión de nuevo.');
      }
      throw error;
    }
    return data;
  },

  async incrementViews(id: string, userId?: string | null): Promise<boolean> {
    if (!id || !userId) return false;
    try {
      const { data, error } = await getSupabaseClient().rpc('track_document_view', { doc_id: id });
      if (error) throw error;
      return Boolean(data);
    } catch {
      try {
        const doc = await SmartDB.getDocument(id);
        if (!doc || doc.userId !== userId) return false;
        await getSupabaseClient()
          .from('documents')
          .update({ views: (doc.views || 0) + 1 })
          .eq('id', id)
          .eq('user_id', userId);
        return true;
      } catch {
        return false;
      }
    }
  },

  async incrementDownloads(id: string): Promise<void> {
    if (!id) return;
    const doc = await SmartDB.getDocument(id);
    if (!doc) return;
    await getSupabaseClient()
      .from('documents')
      .update({ downloads: (doc.downloads || 0) + 1 })
      .eq('id', id);
  },

  async uploadPdf(file: File, userId: string): Promise<{ path: string; publicUrl: string }> {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${userId}/${Date.now()}_${safeName}`;
    const { error: upErr } = await getSupabaseClient().storage.from('pdfs').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: 'application/pdf',
    });
    if (upErr) throw new Error(upErr.message || 'Error al subir archivo. Revisa el bucket "pdfs" en Storage.');
    const { data: urlData } = getSupabaseClient().storage.from('pdfs').getPublicUrl(path);
    return { path, publicUrl: urlData.publicUrl };
  },

  async uploadAvatar(file: File, userId: string): Promise<{ path: string; publicUrl: string }> {
    if (!file || !userId) throw new Error('Avatar no válido');
    const ext = (file.type || 'image/jpeg').split('/')[1] || 'jpg';
    const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
    const path = `${userId}/avatar_${Date.now()}.${safeExt}`;
    const { error: upErr } = await getSupabaseClient().storage.from('avatars').upload(path, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type || 'image/jpeg',
    });
    if (upErr) throw new Error(upErr.message || 'Error al subir avatar. Crea el bucket "avatars" en Supabase.');
    const { data: urlData } = getSupabaseClient().storage.from('avatars').getPublicUrl(path);
    return { path, publicUrl: urlData.publicUrl };
  },

  async deleteAvatar(avatarUrl?: string | null): Promise<void> {
    if (!avatarUrl) return;
    const storagePath = avatarStoragePathFromUrl(avatarUrl);
    if (!storagePath) return;
    await getSupabaseClient().storage.from('avatars').remove([storagePath]);
  },

  async updateDocument(
    documentId: string,
    userId: string,
    {
      title,
      description,
      category,
      categories,
      is_public,
    }: { title: string; description: string; category?: string; categories?: string[]; is_public?: boolean }
  ): Promise<SmartDocument | null> {
    if (!documentId || !userId) throw new Error('Documento no válido');
    const normalizedCategories = normalizeDocumentCategories({ categories, category });
    const payload: Record<string, unknown> = {
      title,
      description,
      category: category || normalizedCategories[0] || 'General',
      categories: normalizedCategories,
      updated_at: new Date().toISOString(),
    };
    if (typeof is_public !== 'undefined') payload.is_public = Boolean(is_public);
    const { data, error } = await getSupabaseClient()
      .from('documents')
      .update(payload)
      .eq('id', documentId)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw new Error(error.message || 'No se pudo actualizar el PDF');
    return mapDocument(data, await getAuthorName(data.user_id));
  },

  async deleteDocument(documentId: string, userId: string): Promise<boolean> {
    if (!documentId || !userId) throw new Error('Documento no válido');
    const doc = await SmartDB.getDocument(documentId);
    if (!doc) throw new Error('Documento no encontrado');
    if (doc.userId !== userId) throw new Error('Solo puedes eliminar tus propios PDFs');

    const { error } = await getSupabaseClient()
      .from('documents')
      .delete()
      .eq('id', documentId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message || 'No se pudo eliminar el PDF');

    const storagePath = doc.filePath || storagePathFromUrl(doc.file_url);
    if (storagePath) {
      await getSupabaseClient().storage.from('pdfs').remove([storagePath]);
    }
    return true;
  },

  async getFavoriteIds(userId?: string | null): Promise<string[]> {
    if (!userId) return [];
    const { data, error } = await getSupabaseClient()
      .from('favorites')
      .select('document_id')
      .eq('user_id', userId);
    if (error) throw error;
    return (data || []).map((f) => f.document_id);
  },

  async getLikeIds(userId?: string | null): Promise<string[]> {
    if (!userId) return [];
    const { data, error } = await getSupabaseClient().from('likes').select('document_id').eq('user_id', userId);
    if (error) throw error;
    return (data || []).map((row) => row.document_id);
  },

  async getFavoriteDocuments(userId: string): Promise<SmartDocument[]> {
    const ids = await SmartDB.getFavoriteIds(userId);
    if (!ids.length) return [];
    const { data, error } = await getSupabaseClient().from('documents').select('*').in('id', ids);
    if (error) throw error;
    return enrichDocuments(data);
  },

  async getCollections(userId: string): Promise<SmartCollection[]> {
    if (!userId) return [];
    const { data, error } = await getSupabaseClient()
      .from('collections')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    if (error) throw error;
    return (data as SmartCollection[]) || [];
  },

  async getCollection(collectionId: string): Promise<SmartCollection | null> {
    if (!collectionId) return null;
    const { data, error } = await getSupabaseClient()
      .from('collections')
      .select('*')
      .eq('id', collectionId)
      .maybeSingle();
    if (error) throw error;
    return (data as SmartCollection) || null;
  },

  async createCollection(
    userId: string,
    { name, description = '' }: { name: string; description?: string }
  ): Promise<SmartCollection> {
    if (!userId) throw new Error('Inicia sesión para crear colecciones');
    const payload = {
      user_id: userId,
      name: String(name || '').trim(),
      description: String(description || '').trim(),
    };
    if (!payload.name) throw new Error('Ponle un nombre a la colección');
    const { data, error } = await getSupabaseClient().from('collections').insert(payload).select().single();
    if (error) throw error;
    return data as SmartCollection;
  },

  async updateCollection(
    collectionId: string,
    userId: string,
    updates: { name?: string; description?: string; is_public?: boolean } = {}
  ): Promise<SmartCollection> {
    if (!collectionId || !userId) throw new Error('Colección no válida');
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if ('name' in updates) payload.name = String(updates.name || '').trim();
    if ('description' in updates) payload.description = String(updates.description || '').trim();
    if ('is_public' in updates) payload.is_public = Boolean(updates.is_public);
    if ('name' in payload && !payload.name) throw new Error('Ponle un nombre a la colección');

    const { data, error } = await getSupabaseClient()
      .from('collections')
      .update(payload)
      .eq('id', collectionId)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw error;
    return data as SmartCollection;
  },

  async deleteCollection(collectionId: string, userId: string): Promise<boolean> {
    if (!collectionId || !userId) throw new Error('Colección no válida');
    const { error } = await getSupabaseClient()
      .from('collections')
      .delete()
      .eq('id', collectionId)
      .eq('user_id', userId);
    if (error) throw error;
    return true;
  },

  async addDocumentToCollection(collectionId: string, documentId: string): Promise<boolean> {
    if (!collectionId || !documentId) throw new Error('Colección o documento no válido');
    const { error } = await getSupabaseClient()
      .from('collection_items')
      .upsert(
        { collection_id: collectionId, document_id: documentId },
        { onConflict: 'collection_id,document_id' }
      );
    if (error) throw error;
    await getSupabaseClient()
      .from('collections')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', collectionId);
    return true;
  },

  async removeDocumentFromCollection(collectionId: string, documentId: string): Promise<boolean> {
    if (!collectionId || !documentId) throw new Error('Colección o documento no válido');
    const { error } = await getSupabaseClient()
      .from('collection_items')
      .delete()
      .eq('collection_id', collectionId)
      .eq('document_id', documentId);
    if (error) throw error;
    await getSupabaseClient()
      .from('collections')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', collectionId);
    return true;
  },

  async getCollectionDocuments(collectionId: string): Promise<SmartDocument[]> {
    if (!collectionId) return [];
    const { data: items, error } = await getSupabaseClient()
      .from('collection_items')
      .select('document_id, created_at')
      .eq('collection_id', collectionId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    const ids = (items || []).map((item) => item.document_id);
    if (!ids.length) return [];
    const { data: docs, error: docsError } = await getSupabaseClient()
      .from('documents')
      .select('*')
      .in('id', ids);
    if (docsError) throw docsError;
    const order = new Map(ids.map((id, index) => [id, index]));
    const sorted = (docs || []).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    return enrichDocuments(sorted);
  },

  async isLiked(userId: string, documentId: string): Promise<boolean> {
    if (!userId) return false;
    const { data } = await getSupabaseClient()
      .from('likes')
      .select('id')
      .eq('user_id', userId)
      .eq('document_id', documentId)
      .maybeSingle();
    return Boolean(data);
  },

  async toggleLike(userId: string, documentId: string): Promise<boolean> {
    if (!userId) throw new Error('Inicia sesión para dar like');
    const liked = await SmartDB.isLiked(userId, documentId);
    if (liked) {
      const { error } = await getSupabaseClient()
        .from('likes')
        .delete()
        .eq('user_id', userId)
        .eq('document_id', documentId);
      if (error) throw error;
      return false;
    }
    const { error } = await getSupabaseClient().from('likes').insert({ user_id: userId, document_id: documentId });
    if (error) throw error;
    return true;
  },

  async getLikesCount(documentId: string): Promise<number> {
    if (!documentId) return 0;
    const { count, error } = await getSupabaseClient()
      .from('likes')
      .select('id', { count: 'exact', head: true })
      .eq('document_id', documentId);
    if (error) throw error;
    return count || 0;
  },

  async isFavorite(userId: string, documentId: string): Promise<boolean> {
    if (!userId) return false;
    const { data } = await getSupabaseClient()
      .from('favorites')
      .select('id')
      .eq('user_id', userId)
      .eq('document_id', documentId)
      .maybeSingle();
    return Boolean(data);
  },

  async toggleFavorite(userId: string, documentId: string): Promise<boolean> {
    if (!userId) throw new Error('Inicia sesión para guardar favoritos');
    if (await SmartDB.isFavorite(userId, documentId)) {
      await getSupabaseClient()
        .from('favorites')
        .delete()
        .eq('user_id', userId)
        .eq('document_id', documentId);
      return false;
    }
    const { error } = await getSupabaseClient()
      .from('favorites')
      .insert({ user_id: userId, document_id: documentId });
    if (error) throw error;
    return true;
  },

  async getComments(documentId: string): Promise<Array<{ id: string; author: string; text: string; date: string }>> {
    const { data: comments, error } = await getSupabaseClient()
      .from('comments')
      .select('*')
      .eq('document_id', documentId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    const ids = [...new Set((comments || []).map((c) => c.user_id))];
    let names: Record<string, string> = {};
    if (ids.length) {
      const { data: users } = await getSupabaseClient().from('users').select('id, username').in('id', ids);
      names = Object.fromEntries((users || []).map((u) => [u.id, u.username]));
    }
    return (comments || []).map((c) => ({
      id: c.id,
      author: names[c.user_id] || 'Usuario',
      text: c.content,
      date: c.created_at ? String(c.created_at).slice(0, 10) : '',
    }));
  },

  async addComment(userId: string, documentId: string, content: string): Promise<void> {
    const { error } = await getSupabaseClient()
      .from('comments')
      .insert({ user_id: userId, document_id: documentId, content });
    if (error) throw error;
  },

  async getReadingProgress(
    userId: string
  ): Promise<Record<string, { progress: number; lastPage: number; doc: { id: string; title: string; category?: string } | null }>> {
    if (!userId) return {};
    const { data: rows, error } = await getSupabaseClient()
      .from('reading_progress')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(10);
    if (error) throw error;
    const map: Record<
      string,
      { progress: number; lastPage: number; doc: { id: string; title: string; category?: string } | null }
    > = {};
    for (const row of rows || []) {
      const { data: doc } = await getSupabaseClient()
        .from('documents')
        .select('id, title, category, categories')
        .eq('id', row.document_id)
        .maybeSingle();
      map[row.document_id] = {
        progress: row.progress || 0,
        lastPage: row.current_page || 1,
        doc: doc as { id: string; title: string; category?: string } | null,
      };
    }
    return map;
  },

  async upsertReadingProgress(
    userId: string,
    documentId: string,
    { currentPage, totalPages, progress }: { currentPage: number; totalPages: number; progress: number }
  ): Promise<void> {
    if (!userId) return;
    await getSupabaseClient()
      .from('reading_progress')
      .upsert(
        {
          user_id: userId,
          document_id: documentId,
          current_page: currentPage,
          total_pages: totalPages,
          progress,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,document_id' }
      );
  },

  async getStats(userId?: string | null): Promise<{ total: number; favorites: number; uploaded: number }> {
    const { count: total } = await getSupabaseClient()
      .from('documents')
      .select('*', { count: 'exact', head: true });
    const favs = userId ? await SmartDB.getFavoriteIds(userId) : [];
    const { count: uploaded } = userId
      ? await getSupabaseClient()
          .from('documents')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', userId)
      : { count: 0 };
    return { total: total || 0, favorites: favs.length, uploaded: uploaded || 0 };
  },
};
