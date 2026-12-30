import { useState } from 'react';
import JSZip from 'jszip';
import { Check, Copy, Download, FileCode, X } from 'lucide-react';
import { BINARY_ASSET_URLS, RUST_SLINT_FILES } from '../rustSource';

interface SourceModalProps {
  onClose: () => void;
}

export function SourceModal({ onClose }: SourceModalProps) {
  const [selectedPath, setSelectedPath] = useState(RUST_SLINT_FILES[0].path);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const selectedFile =
    RUST_SLINT_FILES.find((f) => f.path === selectedPath) ?? RUST_SLINT_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked in sandboxed context
    }
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const zip = new JSZip();
      const root = zip.folder('jelly-reader');
      if (root) {
        for (const file of RUST_SLINT_FILES) {
          root.file(file.path, file.content);
        }
        await Promise.all(
          BINARY_ASSET_URLS.map(async (asset) => {
            try {
              const res = await fetch(asset.url);
              if (res.ok) {
                const buf = await res.arrayBuffer();
                root.file(asset.zipPath, buf);
              }
            } catch {
              // Skip if asset fetch fails
            }
          }),
        );
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'jelly-reader-windows11-rust-slint.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const lines = selectedFile.content.split('\n');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[min(86vh,720px)] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--surface-bg)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-color)] px-5 py-3.5">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
              Rust + Slint GitHub Windows 11 Project
            </h2>
            <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
              Includes Slint UI, ZPDF/MuPDF/PDFium backend, Inno Setup installer, icon & GitHub Actions workflow.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={downloading}
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-[12px] font-medium text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading ? 'Preparing...' : 'Download .ZIP'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close source viewer"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          <div className="jr-scroll w-64 shrink-0 overflow-y-auto border-r border-[var(--border-color)] bg-[var(--chrome-bg)] p-2">
            {RUST_SLINT_FILES.map((file) => {
              const active = file.path === selectedFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`mb-0.5 flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[11.5px] transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <FileCode className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  <span className="truncate font-mono">{file.path}</span>
                </button>
              );
            })}
          </div>

          <div className="flex min-w-0 flex-1 flex-col bg-[#141518] text-neutral-100">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
              <span className="font-mono text-[11.5px] text-neutral-300">{selectedFile.path}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="flex h-6 cursor-pointer items-center gap-1 rounded bg-white/10 px-2 text-[11px] text-neutral-200 hover:bg-white/15"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="jr-scroll flex-1 overflow-auto p-4 font-mono text-[11.5px] leading-relaxed">
              <pre className="m-0">
                {lines.map((line, i) => (
                  <div key={i} className="flex">
                    <span className="mr-4 w-8 shrink-0 select-none text-right text-neutral-600 tabular-nums">
                      {i + 1}
                    </span>
                    <span className="whitespace-pre text-neutral-200">{line}</span>
                  </div>
                ))}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
