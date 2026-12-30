import React from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  onClose: () => void;
}

const SHORTCUTS: { label: string; keys: string }[] = [
  { label: 'Open PDF file', keys: 'Ctrl + O' },
  { label: 'Find text in document', keys: 'Ctrl + F' },
  { label: 'Toggle left sidebar', keys: 'F9' },
  { label: 'Blue Light Filter', keys: 'Ctrl + B' },
  { label: 'Night / Inverted colors', keys: 'Ctrl + I' },
  { label: 'Presentation mode', keys: 'F5' },
  { label: 'Print document', keys: 'Ctrl + P' },
  { label: 'Zoom in / out', keys: 'Ctrl + + / −' },
  { label: 'Reset zoom (100%)', keys: 'Ctrl + 0' },
  { label: 'Fit to width', keys: 'Ctrl + W' },
  { label: 'Rotate clockwise', keys: 'Ctrl + Right' },
  { label: 'Next / Previous page', keys: 'J / K or PgDn / PgUp' },
  { label: 'First / Last page', keys: 'Home / End' },
  { label: 'Toggle dark chrome', keys: 'Ctrl + D' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Keyboard Shortcuts"
        className="flex max-h-[88vh] w-full max-w-[472px] flex-col overflow-hidden rounded-[14px] border border-[var(--border-color)] bg-[var(--surface-bg)] shadow-[0_24px_64px_rgba(0,0,0,0.45)]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-[var(--border-color)] px-5">
          <h2 className="text-[16px] font-bold text-[var(--text-primary)]">Keyboard Shortcuts</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="jr-scroll flex-1 overflow-y-auto px-5 py-1.5">
          {SHORTCUTS.map((row) => (
            <div
              key={row.label}
              className="flex h-[36px] items-center justify-between border-b border-[var(--border-color)]/60 last:border-b-0"
            >
              <span className="text-[13px] text-[var(--text-primary)]">{row.label}</span>
              <kbd className="rounded-[5px] border border-[var(--border-color)] bg-[var(--chrome-bg)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--text-primary)]">
                {row.keys}
              </kbd>
            </div>
          ))}
        </div>

        <div className="flex h-[58px] shrink-0 items-center justify-end px-5">
          <button
            type="button"
            onClick={onClose}
            className="h-[34px] cursor-pointer rounded-[8px] bg-[#18191c] px-5 text-[13px] font-bold text-white transition-opacity hover:opacity-90 dark:bg-white dark:text-[#141518]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
