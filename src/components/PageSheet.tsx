import React, { useEffect, useRef, useState } from 'react';
import type { DocumentTab, SamplePageData } from '../types';

const BASE_W = 612;
const BASE_H = 792;

function highlightText(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark
        key={i}
        className="rounded-[2px] bg-amber-300/80 px-0.5 text-slate-950"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

interface SamplePageContentProps {
  page: SamplePageData;
  searchQuery: string;
  compact?: boolean;
}

const SamplePageContent: React.FC<SamplePageContentProps> = ({
  page,
  searchQuery,
  compact = false,
}) => {
  return (
    <div
      className="flex h-full w-full flex-col justify-between bg-white text-[#1a1d22]"
      style={{
        fontFamily: 'var(--font-serif)',
        padding: compact ? '28px 30px' : '46px 52px',
      }}
    >
      <div>
        <div
          className="mb-6 flex items-center justify-between border-b border-slate-200 pb-2 text-[10px] tracking-wide text-slate-500"
          style={{ fontFamily: 'var(--font-ui)' }}
        >
          <span>{page.headerLeft}</span>
          <span>{page.headerRight}</span>
        </div>

        <div className="space-y-4">
          {page.blocks.map((block, idx) => {
            if (block.kind === 'cover') {
              return (
                <div key={idx} className="pt-10 pb-6">
                  {block.kicker && (
                    <div
                      className="mb-4 text-[11px] font-medium tracking-[0.08em] text-slate-500"
                      style={{ fontFamily: 'var(--font-ui)' }}
                    >
                      {highlightText(block.kicker, searchQuery)}
                    </div>
                  )}
                  <h1 className="mb-4 text-[30px] leading-[1.18] font-bold tracking-tight text-slate-900">
                    {highlightText(block.title ?? '', searchQuery)}
                  </h1>
                  <div className="mb-5 h-[2px] w-14 bg-slate-800" />
                  <p className="max-w-[46ch] text-[15px] leading-[1.65] text-slate-600">
                    {highlightText(block.subtitle ?? '', searchQuery)}
                  </p>
                  {block.meta && (
                    <div
                      className="mt-10 border-t border-slate-200 pt-3 text-[11px] text-slate-500"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {highlightText(block.meta, searchQuery)}
                    </div>
                  )}
                </div>
              );
            }

            if (block.kind === 'heading') {
              return (
                <h2
                  key={idx}
                  className="pt-1 text-[21px] leading-snug font-bold tracking-tight text-slate-900"
                >
                  {highlightText(block.title ?? '', searchQuery)}
                </h2>
              );
            }

            if (block.kind === 'subheading') {
              return (
                <h3
                  key={idx}
                  className="pt-2 text-[15px] font-semibold text-slate-800"
                  style={{ fontFamily: 'var(--font-ui)' }}
                >
                  {highlightText(block.title ?? '', searchQuery)}
                </h3>
              );
            }

            if (block.kind === 'paragraph') {
              return (
                <p key={idx} className="text-[13px] leading-[1.72] text-slate-700">
                  {highlightText(block.body ?? '', searchQuery)}
                </p>
              );
            }

            if (block.kind === 'callout') {
              return (
                <div
                  key={idx}
                  className="my-4 rounded-md border border-slate-200 bg-slate-50 p-4"
                >
                  {block.title && (
                    <div
                      className="mb-1 text-[11px] font-semibold tracking-wide text-slate-800"
                      style={{ fontFamily: 'var(--font-ui)' }}
                    >
                      {highlightText(block.title, searchQuery)}
                    </div>
                  )}
                  <p className="text-[12.5px] leading-[1.6] text-slate-600">
                    {highlightText(block.body ?? '', searchQuery)}
                  </p>
                </div>
              );
            }

            if (block.kind === 'bullets') {
              return (
                <div key={idx} className="space-y-2 pt-1">
                  {block.title && (
                    <div
                      className="text-[12px] font-semibold text-slate-800"
                      style={{ fontFamily: 'var(--font-ui)' }}
                    >
                      {highlightText(block.title, searchQuery)}
                    </div>
                  )}
                  <ul className="list-disc space-y-1.5 pl-5 text-[12.5px] leading-[1.6] text-slate-700">
                    {(block.items ?? []).map((item, i) => (
                      <li key={i}>{highlightText(item, searchQuery)}</li>
                    ))}
                  </ul>
                </div>
              );
            }

            if (block.kind === 'code') {
              return (
                <div
                  key={idx}
                  className="my-2 overflow-hidden rounded-md border border-slate-200 bg-slate-900 text-slate-100"
                >
                  {block.title && (
                    <div
                      className="border-b border-slate-800 px-3 py-1.5 text-[10px] text-slate-400"
                      style={{ fontFamily: 'var(--font-ui)' }}
                    >
                      {highlightText(block.title, searchQuery)}
                    </div>
                  )}
                  <pre
                    className="overflow-x-auto p-3 text-[11px] leading-[1.6]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {block.body}
                  </pre>
                </div>
              );
            }

            if (block.kind === 'table') {
              return (
                <div
                  key={idx}
                  className="my-2 overflow-hidden rounded-md border border-slate-200"
                  style={{ fontFamily: 'var(--font-ui)' }}
                >
                  <table className="w-full border-collapse text-left text-[11.5px]">
                    <thead className="bg-slate-100 text-slate-700">
                      <tr>
                        {(block.headers ?? []).map((h, i) => (
                          <th key={i} className="border-b border-slate-200 px-3 py-2 font-semibold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {(block.rows ?? []).map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-2 tabular-nums">
                              {highlightText(cell, searchQuery)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }

            if (block.kind === 'diagram') {
              return (
                <div key={idx} className="my-3 rounded-md border border-slate-200 bg-slate-50 p-4">
                  {block.title && (
                    <div
                      className="mb-3 text-[11px] font-semibold text-slate-700"
                      style={{ fontFamily: 'var(--font-ui)' }}
                    >
                      {block.title}
                    </div>
                  )}
                  <div
                    className="flex flex-wrap items-center gap-2 text-[11px]"
                    style={{ fontFamily: 'var(--font-ui)' }}
                  >
                    {(block.items ?? []).map((step, i, arr) => (
                      <React.Fragment key={i}>
                        <div className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-800">
                          {step}
                        </div>
                        {i < arr.length - 1 && <span className="text-slate-400">→</span>}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              );
            }

            return null;
          })}
        </div>
      </div>

      <div
        className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-[10.5px] text-slate-400 tabular-nums"
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        <span>Jelly Reader</span>
        <span>{page.pageNumber}</span>
      </div>
    </div>
  );
};

interface PageSheetProps {
  tab: DocumentTab;
  pageNumber: number;
  zoom: number;
  rotation: number;
  invertColors: boolean;
  searchQuery: string;
  thumbnail?: boolean;
}

export const PageSheet: React.FC<PageSheetProps> = ({
  tab,
  pageNumber,
  zoom,
  rotation,
  invertColors,
  searchQuery,
  thumbnail = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfDims, setPdfDims] = useState<{ w: number; h: number }>({
    w: BASE_W,
    h: BASE_H,
  });

  useEffect(() => {
    if (tab.source !== 'pdf' || !tab.pdfProxy || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    (async () => {
      try {
        const page = await tab.pdfProxy!.getPage(pageNumber);
        if (cancelled) return;
        const dpr = Math.min(window.devicePixelRatio || 1, thumbnail ? 1.5 : 2);
        const targetScale = thumbnail ? 0.24 : zoom / 100;
        const viewport = page.getViewport({ scale: targetScale, rotation });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.ceil(viewport.width * dpr);
        canvas.height = Math.ceil(viewport.height * dpr);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        setPdfDims({ w: viewport.width, h: viewport.height });

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({ canvas, canvasContext: ctx, viewport });
        await renderTask.promise;
      } catch {
        // Ignore cancelled render tasks during rapid zoom/scroll
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask) renderTask.cancel();
    };
  }, [tab.source, tab.pdfProxy, pageNumber, zoom, rotation, thumbnail]);

  const filterStyle = invertColors ? 'invert(0.92) hue-rotate(180deg)' : undefined;

  if (tab.source === 'pdf') {
    return (
      <div
        className="relative overflow-hidden bg-white shadow-[0_6px_26px_rgba(0,0,0,0.14)] ring-1 ring-black/5 dark:shadow-[0_10px_32px_rgba(0,0,0,0.45)]"
        style={{
          width: pdfDims.w,
          height: pdfDims.h,
          filter: filterStyle,
          transition: 'filter 180ms ease',
        }}
      >
        <canvas ref={canvasRef} className="block" />
      </div>
    );
  }

  const samplePage = tab.samplePages?.[pageNumber - 1];
  if (!samplePage) return null;

  const scale = thumbnail ? 112 / BASE_W : zoom / 100;
  const displayW = Math.round(BASE_W * scale);
  const displayH = Math.round(BASE_H * scale);
  const isSideways = rotation % 180 !== 0;

  return (
    <div
      className="relative overflow-hidden bg-white"
      style={{
        width: isSideways ? displayH : displayW,
        height: isSideways ? displayW : displayH,
        boxShadow: thumbnail
          ? '0 1px 4px rgba(0,0,0,0.12)'
          : '0 8px 28px rgba(0,0,0,0.13), 0 1px 3px rgba(0,0,0,0.08)',
        filter: filterStyle,
        transition: 'filter 180ms ease',
      }}
    >
      <div
        style={{
          width: BASE_W,
          height: BASE_H,
          transformOrigin: 'top left',
          transform: isSideways
            ? `translate(${rotation === 90 ? displayH : 0}px, ${rotation === 270 ? displayW : 0}px) rotate(${rotation}deg) scale(${scale})`
            : `rotate(${rotation}deg) scale(${scale})${rotation === 180 ? ' translate(-100%, -100%)' : ''}`,
        }}
      >
        <SamplePageContent page={samplePage} searchQuery={searchQuery} compact={thumbnail} />
      </div>
    </div>
  );
};
