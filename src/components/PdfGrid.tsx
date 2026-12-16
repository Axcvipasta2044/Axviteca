'use client';

import React, { useState } from 'react';
import type { SmartDocument } from '@/lib/pdf-utils';
import { PdfCard } from './PdfCard';
import { CollectionPickerModal } from './CollectionPickerModal';

interface PdfGridProps {
  pdfs: SmartDocument[];
  gridClass?: string;
  emptyMessage?: string;
  ownerActions?: boolean;
  collectionActions?: boolean;
  onEdit?: (docId: string) => void;
  onDelete?: (docId: string) => void;
  onRemoveFromCollection?: (docId: string) => void;
}

export function PdfGrid({
  pdfs,
  gridClass,
  emptyMessage = 'No hay documentos aún',
  ownerActions = false,
  collectionActions = false,
  onEdit,
  onDelete,
  onRemoveFromCollection,
}: PdfGridProps) {
  const [pickerPdf, setPickerPdf] = useState<SmartDocument | null>(null);

  if (!pdfs.length) {
    return (
      <div className="empty-state">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="48"
          height="48"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <>
      <div className={`pdf-grid${gridClass ? ` ${gridClass}` : ''}`}>
        {pdfs.map((pdf) => (
          <PdfCard
            key={pdf.id}
            pdf={pdf}
            ownerActions={ownerActions}
            collectionActions={collectionActions}
            onEdit={onEdit}
            onDelete={onDelete}
            onRemoveFromCollection={onRemoveFromCollection}
            onOpenCollectionPicker={(target) => setPickerPdf(target)}
          />
        ))}
      </div>
      {pickerPdf && (
        <CollectionPickerModal pdf={pickerPdf} onClose={() => setPickerPdf(null)} />
      )}
    </>
  );
}
