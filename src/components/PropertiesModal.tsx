import React from 'react';
import { X } from 'lucide-react';
import { ENGINE_OPTIONS, type DocumentTab, type EngineKind } from '../types';

interface PropertiesModalProps {
  tab: DocumentTab;
  activeEngine: EngineKind;
  onClose: () => void;
}

export const PropertiesModal: React.FC<PropertiesModalProps> = ({
  tab,
  activeEngine,
  onClose,
}) => {
  const engineName = ENGINE_OPTIONS.find((e) => e.id === activeEngine)?.name ?? 'ZPDF';
  const rows: { label: string; value: string }[] = [
    { label: 'Filename', value: tab.filename },
    { label: 'Title', value: tab.properties.title },
    { label: 'Author', value: tab.properties.author },
    { label: 'Subject', value: tab.properties.subject },
    { label: 'Active Engine', value: engineName },
    { label: 'Pages', value: `${tab.pageCount}` },
    { label: 'Page Size', value: tab.properties.pageSize },
    { label: 'File Size', value: tab.properties.fileSize },
    { label: 'PDF Version', value: tab.properties.pdfVersion },
    { label: 'Creator', value: tab.properties.creator },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Document Properties"
        className="w-full max-w-[440px] overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--surface-bg)] shadow-[0_24px_60px_rgba(0,0,0,0.28)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-color)] px-5 py-4">
          <h2 className="text-[16px] font-bold tracking-tight text-[var(--text-primary)]">
            Document Properties
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close properties"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="divide-y divide-[var(--border-color)]/60 px-5 py-2">
          {rows.map((r) => (
            <div key={r.label} className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-[12px] font-medium text-[var(--text-secondary)]">
                {r.label}
              </dt>
              <dd className="min-w-0 truncate text-right text-[12.5px] font-medium text-[var(--text-primary)] tabular-nums">
                {r.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex justify-end border-t border-[var(--border-color)] bg-[var(--chrome-bg)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[var(--accent)] px-4 py-1.5 text-[12.5px] font-semibold text-[var(--accent-contrast)] hover:opacity-90"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
