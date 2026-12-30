import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { DocumentTab, OutlineEntry } from './types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function flattenOutline(
  pdf: PDFDocumentProxy,
  items: Awaited<ReturnType<PDFDocumentProxy['getOutline']>> | null,
  depth = 0
): Promise<OutlineEntry[]> {
  if (!items || items.length === 0) return [];
  const entries: OutlineEntry[] = [];
  for (const item of items) {
    let page = 1;
    try {
      let dest = item.dest;
      if (typeof dest === 'string') {
        dest = await pdf.getDestination(dest);
      }
      if (Array.isArray(dest) && dest[0]) {
        const idx = await pdf.getPageIndex(dest[0] as Parameters<PDFDocumentProxy['getPageIndex']>[0]);
        page = idx + 1;
      }
    } catch {
      page = 1;
    }
    entries.push({ title: item.title || 'Untitled section', page, depth });
    if (item.items && item.items.length > 0 && depth < 3) {
      const children = await flattenOutline(pdf, item.items, depth + 1);
      entries.push(...children);
    }
  }
  return entries;
}

export async function loadRealPdfFile(file: File, engineLabel: string): Promise<DocumentTab> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const firstPage = await pdf.getPage(1);
  const vp = firstPage.getViewport({ scale: 1 });
  const rawOutline = await pdf.getOutline().catch(() => null);
  const outline = await flattenOutline(pdf, rawOutline);
  const meta = await pdf.getMetadata().catch(() => null);
  const info = (meta?.info ?? {}) as Record<string, string | undefined>;

  // Extract text lazily up to 60 pages for fast local search
  const maxExtract = Math.min(pdf.numPages, 60);
  const pageTexts: string[] = [];
  for (let i = 1; i <= maxExtract; i++) {
    try {
      const p = await pdf.getPage(i);
      const textContent = await p.getTextContent();
      const text = textContent.items
        .map((it) => ('str' in it ? it.str : ''))
        .join(' ');
      pageTexts.push(text);
    } catch {
      pageTexts.push('');
    }
  }

  return {
    id: `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    filename: file.name,
    source: 'pdf',
    currentPage: 1,
    pageCount: pdf.numPages,
    zoom: 100,
    rotation: 0,
    bookmarks: [],
    outline,
    attachments: [],
    properties: {
      title: info.Title || file.name.replace(/\.pdf$/i, ''),
      author: info.Author || 'Unknown',
      creator: info.Creator || engineLabel,
      pdfVersion: info.PDFFormatVersion || '1.7',
      pageSize: `${Math.round(vp.width)} × ${Math.round(vp.height)} pt`,
      fileSize: formatBytes(file.size),
      subject: info.Subject || 'Opened local PDF document',
    },
    pdfProxy: pdf,
    pageTexts,
  };
}
