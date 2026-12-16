'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { PdfGrid } from '@/components/PdfGrid';
import { DocumentEditorModal } from '@/components/DocumentEditorModal';
import { useApp } from '@/components/AppProvider';
import { SmartDB } from '@/lib/supabase';
import { initials, type SmartCategory, type SmartDocument } from '@/lib/pdf-utils';

function isStorageAvatar(url?: string | null): boolean {
  return /^https?:\/\/.+\/storage\/v1\/object\/public\/avatars\//i.test(String(url || ''));
}

async function fileToOptimizedAvatar(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
    throw new Error('Usa una imagen JPG, PNG o WebP');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('La imagen es muy pesada. Usa una menor de 8 MB');
  }

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen'));
    };
    img.src = url;
  });

  const cropSize = Math.min(image.width, image.height);
  const sx = Math.max(0, Math.floor((image.width - cropSize) / 2));
  const sy = Math.max(0, Math.floor((image.height - cropSize) / 2));
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 320;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo preparar la imagen');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, sx, sy, cropSize, cropSize, 0, 0, 320, 320);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (!result) reject(new Error('No se pudo preparar la imagen'));
        else resolve(result);
      },
      'image/jpeg',
      0.86
    );
  });

  if (blob.size > 700 * 1024) {
    throw new Error('La imagen sigue siendo muy grande. Prueba otra foto');
  }

  return new File([blob], `avatar_${Date.now()}.jpg`, { type: 'image/jpeg' });
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, profile, loadingAuth, showToast, refreshUserState } = useApp();

  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [avatarDraft, setAvatarDraft] = useState('');
  const [avatarUploadFile, setAvatarUploadFile] = useState<File | null>(null);
  const [avatarMarkedRemoved, setAvatarMarkedRemoved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [uploaded, setUploaded] = useState<SmartDocument[]>([]);
  const [favorites, setFavorites] = useState<SmartDocument[]>([]);
  const [categories, setCategories] = useState<SmartCategory[]>([]);
  const [activeTab, setActiveTab] = useState<'uploaded' | 'favorites'>('uploaded');
  const [editingDoc, setEditingDoc] = useState<SmartDocument | null>(null);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const avatarObjectUrlRef = useRef('');

  useEffect(() => {
    if (!loadingAuth && !user) {
      router.replace('/login?redirect=/profile');
    }
  }, [loadingAuth, user, router]);

  useEffect(() => {
    if (profile || user) {
      setEditName(profile?.username || user?.email?.split('@')[0] || 'Usuario');
      setEditBio(profile?.bio || '');
      if (!avatarUploadFile && !avatarMarkedRemoved) {
        setAvatarDraft(profile?.avatar || '');
      }
    }
  }, [profile, user, avatarUploadFile, avatarMarkedRemoved]);

  const loadLibrary = useCallback(async () => {
    if (!user) return;
    try {
      const [userDocs, favDocs, cats] = await Promise.all([
        SmartDB.getUserDocuments(user.id).catch(() => []),
        SmartDB.getFavoriteDocuments(user.id).catch(() => []),
        SmartDB.getCategories().catch(() => []),
      ]);
      setUploaded(userDocs);
      setFavorites(favDocs);
      setCategories(cats);
    } catch {
      showToast('No se pudieron cargar tus libros');
    }
  }, [user, showToast]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    return () => {
      if (avatarObjectUrlRef.current) URL.revokeObjectURL(avatarObjectUrlRef.current);
    };
  }, []);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const optimized = await fileToOptimizedAvatar(file);
      if (avatarObjectUrlRef.current) URL.revokeObjectURL(avatarObjectUrlRef.current);
      const nextUrl = URL.createObjectURL(optimized);
      avatarObjectUrlRef.current = nextUrl;
      setAvatarUploadFile(optimized);
      setAvatarDraft(nextUrl);
      setAvatarMarkedRemoved(false);
      showToast('Foto lista para guardar');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo procesar la imagen');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = async () => {
    if (!user || !editName.trim()) return;
    setSaving(true);
    try {
      let nextAvatar: string | null = profile?.avatar || null;
      if (avatarUploadFile) {
        if (isStorageAvatar(profile?.avatar)) {
          await SmartDB.deleteAvatar(profile?.avatar);
        }
        const uploadedAvatar = await SmartDB.uploadAvatar(avatarUploadFile, user.id);
        nextAvatar = uploadedAvatar.publicUrl;
      } else if (avatarMarkedRemoved) {
        if (isStorageAvatar(profile?.avatar)) {
          await SmartDB.deleteAvatar(profile?.avatar);
        }
        nextAvatar = null;
      }

      await SmartDB.updateProfile(user.id, {
        username: editName.trim(),
        bio: editBio.trim(),
        avatar: nextAvatar,
      });

      if (avatarObjectUrlRef.current) {
        URL.revokeObjectURL(avatarObjectUrlRef.current);
        avatarObjectUrlRef.current = '';
      }
      setAvatarUploadFile(null);
      setAvatarMarkedRemoved(false);
      await refreshUserState();
      showToast('Perfil actualizado');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar perfil');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    if (!user) return;
    const doc = uploaded.find((item) => item.id === docId);
    if (!doc) return;
    if (!window.confirm(`¿Eliminar "${doc.title}"? Esta acción no se puede deshacer.`)) return;
    try {
      await SmartDB.deleteDocument(docId, user.id);
      showToast('PDF eliminado');
      await loadLibrary();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar');
    }
  };

  const displayName = editName || profile?.username || user?.email?.split('@')[0] || 'Usuario';
  const joinedLabel = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('es-ES', { year: 'numeric', month: 'long' })
    : '—';

  return (
    <AppShell
      title="Perfil"
      pageKey="profile"
      topbarRight={
        <button
          type="button"
          className="btn btn--primary btn--sm"
          disabled={saving}
          onClick={handleSaveProfile}
        >
          {saving ? 'Guardando...' : 'Guardar'}
        </button>
      }
    >
      <div className="profile-header">
        <div className="profile-avatar profile-avatar--hero">
          {avatarDraft ? <img src={avatarDraft} alt="" /> : initials(displayName)}
        </div>

        <div className="profile-info">
          <h2 className="profile-info__name">{displayName}</h2>
          <p className="profile-info__email">{profile?.email || user?.email || '-'}</p>
          <p className="text-secondary profile-info__bio">{profile?.bio || ''}</p>
          <div className="profile-meta">
            <div className="profile-meta__item">
              <strong>{favorites.length}</strong>
              <span>Favoritos</span>
            </div>
            <div className="profile-meta__item">
              <strong>{uploaded.length}</strong>
              <span>Subidos</span>
            </div>
            <div className="profile-meta__item">
              <strong>{joinedLabel}</strong>
              <span>Miembro</span>
            </div>
          </div>
        </div>

        <div className="card card--flat profile-editor">
          <h3 className="h3">Editar</h3>
          <div className="profile-photo-editor">
            <div className="profile-avatar profile-avatar--editor">
              {avatarDraft ? <img src={avatarDraft} alt="" /> : initials(displayName)}
            </div>
            <div className="profile-photo-editor__copy">
              <div className="input-label">Foto de perfil</div>
              <p className="text-muted">JPG, PNG o WebP. Se ajusta automáticamente antes de guardarse.</p>
              <div className="profile-photo-editor__actions">
                <input
                  ref={avatarInputRef}
                  className="sr-only"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarChange}
                />
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => avatarInputRef.current?.click()}
                >
                  Elegir foto
                </button>
                {avatarDraft && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => {
                      setAvatarUploadFile(null);
                      setAvatarMarkedRemoved(true);
                      setAvatarDraft('');
                    }}
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="input-group">
            <label className="input-label" htmlFor="edit-name">
              Nombre
            </label>
            <input
              id="edit-name"
              className="input"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
          </div>

          <div className="input-group mt-md">
            <label className="input-label" htmlFor="edit-bio">
              Bio
            </label>
            <textarea
              id="edit-bio"
              className="input"
              rows={3}
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab ${activeTab === 'uploaded' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('uploaded')}
        >
          Mis subidas
        </button>
        <button
          type="button"
          className={`tab ${activeTab === 'favorites' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('favorites')}
        >
          Favoritos
        </button>
      </div>

      {activeTab === 'uploaded' ? (
        <PdfGrid
          pdfs={uploaded}
          ownerActions
          onEdit={(docId) => {
            const target = uploaded.find((d) => d.id === docId) || null;
            setEditingDoc(target);
          }}
          onDelete={handleDeleteDoc}
          emptyMessage="Aún no has subido documentos"
        />
      ) : (
        <PdfGrid pdfs={favorites} emptyMessage="Aún no tienes favoritos" />
      )}

      {editingDoc && user && (
        <DocumentEditorModal
          pdf={editingDoc}
          categoriesList={categories}
          onClose={() => setEditingDoc(null)}
          onSave={async (id, payload) => {
            await SmartDB.updateDocument(id, user.id, payload);
            showToast('PDF actualizado');
            await loadLibrary();
          }}
        />
      )}
    </AppShell>
  );
}
