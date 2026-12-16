import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

function escapePdfText(value: string): string {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function normalizeText(raw: string): string {
  return String(raw || '')
    .replace(/\r/g, '')
    .replace(/\u00a0/g, ' ')
    .trim();
}

function splitParagraphs(text: string): string[] {
  const cleaned = normalizeText(text);
  if (!cleaned) return ['Documento vacio.'];
  return cleaned
    .split(/\n{2,}/)
    .map((block) =>
      block
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .join(' ')
    )
    .filter(Boolean);
}

function textToPdfBuffer(text: string): Buffer {
  const paragraphs = splitParagraphs(text);
  const lines: string[] = [];

  paragraphs.forEach((paragraph) => {
    const words = paragraph.split(/\s+/);
    let current = '';
    words.forEach((word) => {
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length > 90) {
        if (current) lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    });
    if (current) lines.push(current);
    lines.push('');
  });

  const pageHeight = 792;
  const startY = 750;
  const lineHeight = 16;
  const pages: Array<Array<{ text: string; y: number }>> = [];
  let currentPage: Array<{ text: string; y: number }> = [];
  let currentY = startY;

  lines.forEach((line) => {
    if (currentY < 60) {
      pages.push(currentPage);
      currentPage = [];
      currentY = startY;
    }
    currentPage.push({ text: line, y: currentY });
    currentY -= lineHeight;
  });

  if (!currentPage.length) {
    currentPage.push({ text: 'Documento vacio.', y: startY });
  }
  pages.push(currentPage);

  const objects: string[] = [];
  const pageObjectIds: number[] = [];

  pages.forEach((pageLines) => {
    const contentStream = [
      'BT',
      '/F1 11 Tf',
      ...pageLines.map(({ text: lineText, y }) => `1 0 0 1 50 ${y} Tm (${escapePdfText(lineText)}) Tj`),
      'ET',
    ].join('\n');

    const contentId = objects.length + 4;
    const pageId = contentId + 1;
    objects.push(
      `<< /Length ${Buffer.byteLength(contentStream, 'utf8')} >>\nstream\n${contentStream}\nendstream`
    );
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 ${pageHeight}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageObjectIds.push(pageId);
  });

  const pdfObjects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...objects,
  ];

  let output = '%PDF-1.4\n';
  const offsets = [0];

  pdfObjects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(output, 'utf8'));
    output += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefStart = Buffer.byteLength(output, 'utf8');
  output += `xref\n0 ${pdfObjects.length + 1}\n`;
  output += '0000000000 65535 f \n';
  offsets.slice(1).forEach((offset) => {
    output += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  output += `trailer\n<< /Size ${pdfObjects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return Buffer.from(output, 'utf8');
}

function rtfToText(buffer: Buffer): string {
  return buffer
    .toString('latin1')
    .replace(/\\par[d]?/gi, '\n')
    .replace(/\\tab/gi, '\t')
    .replace(/\\'[0-9a-fA-F]{2}/g, '')
    .replace(/\\u-?\d+\??/g, '')
    .replace(/\\[a-z]+\d* ?/gi, ' ')
    .replace(/[{}]/g, '')
    .replace(/\n{3,}/g, '\n\n');
}

function getFileExtension(filename: string): string {
  const match = String(filename || '')
    .toLowerCase()
    .match(/(\.[^.]+)$/);
  return match ? match[1] : '';
}

function pdfResponse(filename: string, buffer: Buffer): NextResponse {
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const uploaded = formData.get('file');

    if (!uploaded || typeof uploaded === 'string') {
      return new NextResponse('No se subió ningún archivo.', {
        status: 400,
        headers: { 'Access-Control-Allow-Origin': '*' },
      });
    }

    const arrayBuffer = await uploaded.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!buffer.length) {
      return new NextResponse('El archivo está vacío.', {
        status: 400,
        headers: { 'Access-Control-Allow-Origin': '*' },
      });
    }

    const filename = uploaded.name || 'document';
    const extension = getFileExtension(filename);
    const outputName = `${filename.replace(/\.[^.]+$/, '') || 'document'}.pdf`;

    if (extension === '.pdf') {
      return pdfResponse(outputName, buffer);
    }

    if (extension === '.txt') {
      const text = buffer.toString('utf8');
      return pdfResponse(outputName, textToPdfBuffer(text));
    }

    if (extension === '.rtf') {
      return pdfResponse(outputName, textToPdfBuffer(rtfToText(buffer)));
    }

    return new NextResponse('Formato no soportado. Usa PDF, TXT o RTF.', {
      status: 400,
      headers: { 'Access-Control-Allow-Origin': '*' },
    });
  } catch (error) {
    console.error('convert API error', error);
    return new NextResponse(error instanceof Error ? error.message : 'Error al convertir el archivo.', {
      status: 500,
      headers: { 'Access-Control-Allow-Origin': '*' },
    });
  }
}
