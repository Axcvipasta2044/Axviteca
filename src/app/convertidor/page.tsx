'use client';

import React, { useRef, useState } from 'react';
import { AppShell } from '@/components/AppShell';

export default function ConvertidorPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [status, setStatus] = useState('Sin archivo seleccionado.');
  const [isError, setIsError] = useState(false);
  const [converting, setConverting] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState('');
  const [downloadName, setDownloadName] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pickFile = (file?: File | null) => {
    setSelectedFile(file || null);
    setDownloadUrl('');
    if (!file) {
      setStatus('Sin archivo seleccionado.');
      setIsError(false);
      return;
    }
    setStatus(`Archivo listo: ${file.name}`);
    setIsError(false);
  };

  const handleConvert = async () => {
    if (!selectedFile) {
      setStatus('Selecciona un archivo antes de convertir.');
      setIsError(true);
      return;
    }

    setConverting(true);
    setStatus('Convirtiendo a PDF, por favor espera...');
    setIsError(false);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch('/api/convert', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(text || 'No se pudo convertir el archivo.');
      }

      const blob = await response.blob();
      if (!blob || blob.size === 0) {
        throw new Error('La conversión devolvió un archivo vacío.');
      }

      const filename = `${(selectedFile.name || 'document').replace(/\.[^.]+$/, '')}.pdf`;
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setDownloadName(filename);
      setStatus(`PDF listo: ${filename}`);

      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Error al convertir el archivo.');
      setIsError(true);
    } finally {
      setConverting(false);
    }
  };

  return (
    <AppShell title="Convertidor PDF" pageKey="convertidor">
      <div className="converter-panel">
        <h2 className="h3 mb-sm">Convierte tu archivo a PDF</h2>
        <p className="text-muted text-sm mb-xl">
          Compatible con PDF, TXT y RTF. Si tienes otro formato, guárdalo primero como TXT o RTF para convertirlo aquí.
        </p>

        <div
          className={`converter-dropzone ${dragOver ? 'is-dragover' : ''}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            pickFile(e.dataTransfer.files?.[0]);
          }}
        >
          <strong>Selecciona un archivo compatible</strong>
          <p className="text-sm text-muted">
            Arrastra y suelta un PDF, TXT o RTF, o tócalo para buscarlo en tu dispositivo
          </p>
          <input
            ref={fileInputRef}
            id="convert-file"
            type="file"
            accept="application/pdf,application/rtf,text/plain,.rtf,.txt,.pdf"
            onChange={(e) => pickFile(e.target.files?.[0])}
            onClick={(e) => e.stopPropagation()}
          />
        </div>

        <div className="converter-actions">
          <button
            type="button"
            className="btn btn--primary"
            disabled={converting}
            onClick={handleConvert}
          >
            {converting ? 'Convirtiendo...' : 'Convertir a PDF'}
          </button>

          {downloadUrl && (
            <a className="btn btn--secondary" href={downloadUrl} download={downloadName}>
              Descargar {downloadName}
            </a>
          )}
        </div>

        <div
          className={`converter-status ${isError ? 'converter-status--error' : ''}`}
          aria-live="polite"
        >
          {status}
        </div>
      </div>
    </AppShell>
  );
}
