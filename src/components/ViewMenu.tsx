import React, { useEffect, useRef } from 'react';
import {
  BookOpen,
  Code2,
  Info,
  Keyboard,
  Maximize2,
  RotateCw,
  ScrollText,
} from 'lucide-react';

interface ViewMenuProps {
  zoom: number;
  continuous: boolean;
  dualPage: boolean;
  onRotate: () => void;
  onFitPage: () => void;
  onFitWidth: () => void;
  onToggleContinuous: () => void;
  onToggleDualPage: () => void;
  onPresentation: () => void;
  onProperties: () => void;
  onShortcuts: () => void;
  onOpenSource: () => void;
  onClose: () => void;
}

export const ViewMenu: React.FC<ViewMenuProps> = ({
  zoom,
  continuous,
  dualPage,
  onRotate,
  onFitPage,
  onFitWidth,
  onToggleContinuous,
  onToggleDualPage,
  onPresentation,
  onProperties,
  onShortcuts,
  onOpenSource,
  onClose,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const timer = window.setTimeout(() => {
      window.addEventListener('mousedown', onDown);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('mousedown', onDown);
    };
  }, [onClose]);

  const itemClass =
    'flex w-full cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-[13px] text-[var(--text-primary)] transition-colors hover:bg-[var(--hover-bg)]';

  return (
    <div
      ref={ref}
      role="menu"
      aria-label="View options"
      className="fixed top-[50px] right-[16px] z-40 w-[244px] rounded-[12px] border border-[var(--border-color)] bg-[var(--surface-bg)] p-1.5 shadow-[0_14px_38px_rgba(0,0,0,0.22)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.62)]"
    >
      <button
        type="button"
        onClick={() => {
          onRotate();
          onClose();
        }}
        className={itemClass}
      >
        <span className="text-[var(--text-secondary)]">Rotate</span>
        <RotateCw className="h-4 w-4 text-[var(--text-primary)]" />
      </button>

      <div className="flex items-center justify-between px-3 py-2 text-[13px]">
        <span className="text-[var(--text-secondary)]">Zoom</span>
        <span className="font-bold text-[var(--text-primary)] tabular-nums">{zoom}%</span>
      </div>

      <div className="my-1 h-px bg-[var(--border-color)]" />

      <button
        type="button"
        onClick={() => {
          onFitPage();
          onClose();
        }}
        className={itemClass}
      >
        <span>Fit Page</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onFitWidth();
          onClose();
        }}
        className={itemClass}
      >
        <span>Fit Width</span>
      </button>

      <div className="my-1 h-px bg-[var(--border-color)]" />

      <button type="button" onClick={onToggleContinuous} className={itemClass}>
        <span className="flex items-center gap-2.5">
          <ScrollText className="h-4 w-4 text-[var(--text-secondary)]" />
          Continuous
        </span>
        <span className="text-[12.5px] font-bold text-[var(--accent-text)]">
          {continuous ? 'On' : 'Off'}
        </span>
      </button>

      <button type="button" onClick={onToggleDualPage} className={itemClass}>
        <span className="flex items-center gap-2.5">
          <BookOpen className="h-4 w-4 text-[var(--text-secondary)]" />
          Dual Page
        </span>
        <span className="text-[12.5px] font-bold text-[var(--accent-text)]">
          {dualPage ? 'On' : 'Off'}
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          onPresentation();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2.5">
          <Maximize2 className="h-4 w-4 text-[var(--text-secondary)]" />
          Presentation
        </span>
        <span className="text-[12px] text-[var(--text-muted)]">F5</span>
      </button>

      <div className="my-1 h-px bg-[var(--border-color)]" />

      <button
        type="button"
        onClick={() => {
          onProperties();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2.5">
          <Info className="h-4 w-4 text-[var(--text-secondary)]" />
          Properties
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          onShortcuts();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2.5">
          <Keyboard className="h-4 w-4 text-[var(--text-secondary)]" />
          Keyboard Shortcuts
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          onOpenSource();
          onClose();
        }}
        className={itemClass}
      >
        <span className="flex items-center gap-2.5">
          <Code2 className="h-4 w-4 text-[var(--text-secondary)]" />
          Rust + Slint &amp; Installer
        </span>
      </button>
    </div>
  );
};
