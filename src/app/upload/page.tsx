'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UploadCloud } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useApp } from '@/components/AppProvider';
import { SmartDB } from '@/lib/supabase';
import {
  containsForbiddenTitle,
  DEFAULT_CATEGORIES,
  formatBytes,
  type SmartCategory,
} from '@/lib/pdf-utils';

const MAX_SIZE = 25 * 1024 * 1024;

export default function UploadPage() {
  const router = useRouter();
  const { user, loadingAuth, showToast } = useApp();

  const [categories, setCategories] = useState<SmartCategory[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['General']);
  const [showAllCats, setShowAllCats] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [statusLabel, setStatusLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!loadingAuth && !user) {
      router.replace('/login?redirect=/upload');
    }
  }, [loadingAuth, user, router]);

  useEffect(() => {
    SmartDB.getCategories()
      .then((cats) => setCategories(cats))
      .catch(() => setCategories([]));
  }, []);

  const allCategoryNames = Array.from(
    new Set(
      (categories.length ? categories.map((c) => c.name) : DEFAULT_CATEGORIES)
        .map((n) => n.trim())
        .filter((n) => n && n.toLowerCase() !== 'todas')
    )
  );
  const visibleCats = showAllCats ? allCategoryNames : allCategoryNames.slice(0, 8);

  const toggleCategory = (name: string) => {
    setSelectedCategories((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const renderPreview = async (file: File) => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      canvas.style.display = 'none';
      return;
    }
    canvas.style.display = 'block';
    const url = URL.createObjectURL(file);
    try {
      const pdfjs = await import('pdfjs-dist');
      if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      }
      const pdf = await pdfjs.getDocument(url).promise;
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 0.45 });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport }).promise;
      }
    } catch {
      canvas.style.display = 'none';
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleFile = (file?: File | null) => {
    if (!file) return;
    const accepted = new Set(['application/pdf', 'application/rtf', 'text/plain']);
    const allowedExt = ['.pdf', '.rtf', '.txt'];
    const name = (file.name || '').toLowerCase();
    const byExt = allowedExt.some((ext) => name.endsWith(ext));
    if (!accepted.has(file.type) && !byExt) {
      showToast('Tipo de archivo no soportado. Usa PDF, RTF o TXT.');
      return;
    }
    if (file.size > MAX_SIZE) {
      showToast('Máximo 25 MB');
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
    if (file.type === 'application/pdf' || name.endsWith('.pdf')) {
      setTimeout(() => renderPreview(file), 50);
    } else {
      showToast('Este archivo será convertido a PDF antes de publicarlo');
    }
  };

  const convertToPdf = async (file: File): Promise<File> => {
    const formData = new FormData();
    formData.append('file', file);
    const resp = await fetch('/api/convert', { method: 'POST', body: formData });
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      throw new Error(text || 'Error en conversión');
    }
    const blob = await resp.blob();
    if (!blob || blob.size === 0) throw new Error('Archivo convertido vacío');
    const name = (file.name || 'document').replace(/\.[^.]+$/, '') + '.pdf';
    return new File([blob], name, { type: 'application/pdf' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      showToast('Selecciona un PDF, TXT o RTF');
      return;
    }
    if (!user) {
      router.push('/login?redirect=/upload');
      return;
    }

    const finalTitle = title.trim() || selectedFile.name.replace(/\.[^.]+$/, '');
    if (containsForbiddenTitle(finalTitle)) {
      showToast('Esas palabras están prohibidas en el título');
      return;
    }

    const finalCategories = selectedCategories.length ? selectedCategories : ['General'];

    setSubmitting(true);
    try {
      await SmartDB.ensureUserProfile(user);
      let fileToUpload = selectedFile;
      if (selectedFile.type !== 'application/pdf' && !selectedFile.name.toLowerCase().endsWith('.pdf')) {
        setStatusLabel('Convirtiendo a PDF...');
        fileToUpload = await convertToPdf(selectedFile);
      }

      setStatusLabel('Subiendo archivo...');
      const { path, publicUrl } = await SmartDB.uploadPdf(fileToUpload, user.id);

      await SmartDB.insertDocument({
        title: finalTitle,
        description: description.trim(),
        category: finalCategories[0] || 'General',
        categories: finalCategories,
        file_url: publicUrl,
        file_path: path,
        user_id: user.id,
        is_public: isPublic,
        views: 0,
        downloads: 0,
      });

      showToast('PDF publicado');
      router.push('/dashboard?all=1');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al subir');
      setSubmitting(false);
      setStatusLabel('');
    }
  };

  if (loadingAuth || !user) {
    return (
      <AppShell title="Subir PDF" pageKey="upload">
        <p className="text-muted text-sm">Verificando sesión...</p>
      </AppShell>
    );
  }

  return (
    <AppShell title="Subir PDF" pageKey="upload">
      <div
        id="upload-zone"
        className={`upload-zone ${dragOver ? 'is-dragover' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
      >
        <UploadCloud size={36} style={{ margin: '0 auto 0.5rem', color: 'var(--color-primary)' }} />
        <p style={{ fontWeight: 700, marginBottom: '0.25rem' }}>
          Toca o arrastra tu archivo aquí
        </p>
        <p className="text-muted text-sm">PDF, TXT o RTF · Máximo 25 MB</p>
        <input
          ref={fileInputRef}
          id="file-input"
          type="file"
          className="sr-only"
          accept="application/pdf,application/rtf,text/plain,.pdf,.rtf,.txt"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>

      {selectedFile && (
        <div id="upload-preview" className="upload-preview is-visible">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <div>
              <strong id="preview-name">{selectedFile.name}</strong>
              <p id="preview-size" className="text-muted text-sm">
                {formatBytes(selectedFile.size)}
              </p>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setSelectedFile(null)}
            >
              Quitar
            </button>
          </div>
          <canvas ref={previewCanvasRef} id="preview-canvas" className="upload-preview__canvas" />
        </div>
      )}

      <form id="upload-form" className="upload-form" onSubmit={handleSubmit}>
        <div className="input-group">
          <label className="input-label" htmlFor="upload-title">
            Título del documento
          </label>
          <input
            id="upload-title"
            name="title"
            className="input"
            placeholder="Ej: Cálculo diferencial — Guía completa"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="input-group">
          <label className="input-label">Categorías</label>
          <div className="category-pills-wrapper">
            {visibleCats.map((cat) => {
              const active = selectedCategories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  className={`category-pill ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => toggleCategory(cat)}
                >
                  {cat}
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
        </div>

        <div className="input-group">
          <label className="input-label" htmlFor="upload-desc">
            Descripción (opcional)
          </label>
          <textarea
            id="upload-desc"
            name="description"
            className="input"
            rows={4}
            placeholder="Resume de qué trata este material..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="input-group">
          <label className="input-label">Visibilidad</label>
          <label className="toggle">
            <input
              type="checkbox"
              name="is_public"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
            />
            <span className="toggle__slider" />
            <span className="toggle__label">
              {isPublic ? 'Público (visible en la biblioteca)' : 'Privado (solo visible para ti)'}
            </span>
          </label>
        </div>

        <button type="submit" id="upload-submit" className="btn btn--primary btn--lg" disabled={submitting}>
          {submitting ? statusLabel || 'Subiendo...' : 'Publicar en Smart Aula'}
        </button>
      </form>
    </AppShell>
  );
}
