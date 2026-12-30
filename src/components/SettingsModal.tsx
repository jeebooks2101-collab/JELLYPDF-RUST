import React from 'react';
import {
  BookOpen,
  Check,
  Contrast,
  Cpu,
  Eye,
  Moon,
  Palette,
  ScrollText,
  Sun,
  X,
} from 'lucide-react';
import {
  COLOR_THEMES,
  ENGINE_OPTIONS,
  MEMORY_PROFILES,
  type AppSettings,
} from '../types';

interface SettingsModalProps {
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onOpenBlueLight: () => void;
  onOpenSource: () => void;
  onDone: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdate,
  onOpenBlueLight,
  onOpenSource,
  onDone,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onDone();
      }}
    >
      <div
        role="dialog"
        aria-label="Settings"
        className="flex max-h-[88vh] w-full max-w-[492px] flex-col overflow-hidden rounded-[14px] border border-[var(--border-color)] bg-[var(--surface-bg)] shadow-[0_24px_64px_rgba(0,0,0,0.45)]"
      >
        {/* Header with glossy purple JellyReader logo */}
        <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-[var(--border-color)] px-5">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/image_c5ac06d7.png"
              alt="Jelly Reader"
              className="h-7 w-7 object-contain"
            />
            <h2 className="text-[16px] font-bold text-[var(--text-primary)]">Settings</h2>
          </div>
          <button
            type="button"
            onClick={onDone}
            aria-label="Close settings"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="jr-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Appearance */}
          <section className="space-y-2">
            <div className="text-[12px] font-medium text-[var(--text-secondary)]">Appearance</div>
            <div className="grid grid-cols-2 gap-1 rounded-[8px] bg-[#efece6] p-[3px] dark:bg-[#1b1c20]">
              <button
                type="button"
                onClick={() => onUpdate({ themeMode: 'light' })}
                className={`flex h-[32px] cursor-pointer items-center justify-center gap-2 rounded-[6px] text-[12.5px] transition-all ${
                  settings.themeMode === 'light'
                    ? 'bg-white font-bold text-[var(--text-primary)] shadow-sm dark:bg-[#2f3138]'
                    : 'font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Sun className="h-4 w-4" />
                Light Mode
              </button>
              <button
                type="button"
                onClick={() => onUpdate({ themeMode: 'dark' })}
                className={`flex h-[32px] cursor-pointer items-center justify-center gap-2 rounded-[6px] text-[12.5px] transition-all ${
                  settings.themeMode === 'dark'
                    ? 'bg-white font-bold text-[var(--text-primary)] shadow-sm dark:bg-[#2f3138]'
                    : 'font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Moon className="h-4 w-4" />
                Dark Mode
              </button>
            </div>
          </section>

          {/* Color Theme 2×2 Cards */}
          <section className="space-y-2">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
              <Palette className="h-3.5 w-3.5" />
              Color Theme
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {COLOR_THEMES.map((theme) => {
                const selected = settings.colorTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onUpdate({ colorTheme: theme.id })}
                    className={`flex h-[62px] cursor-pointer items-center justify-between rounded-[10px] border px-3 text-left transition-all ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-color)] bg-[var(--surface-bg)] hover:bg-[var(--hover-bg)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px]"
                        style={{ backgroundColor: theme.swatch }}
                      >
                        <span className="h-2.5 w-2.5 rounded-full bg-[#141518] ring-1 ring-white/55" />
                      </span>
                      <div>
                        <div className="text-[13px] font-bold leading-tight text-[var(--text-primary)]">
                          {theme.label}
                        </div>
                        <div className="text-[11px] leading-tight text-[var(--text-secondary)]">
                          {theme.subtitle}
                        </div>
                      </div>
                    </div>
                    {selected && (
                      <Check className="h-4 w-4 shrink-0 text-[var(--accent-text)]" strokeWidth={2.5} />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Rendering Engine (ZPDF default, MuPDF, PDFium) */}
          <section className="space-y-2">
            <div className="text-[12px] font-medium text-[var(--text-secondary)]">
              Rendering Engine
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-[8px] bg-[#efece6] p-[3px] dark:bg-[#1b1c20]">
              {ENGINE_OPTIONS.map((eng) => {
                const selected = settings.engine === eng.id;
                return (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => onUpdate({ engine: eng.id })}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-[6px] px-2 py-2 transition-all ${
                      selected
                        ? 'bg-white text-[var(--text-primary)] shadow-sm dark:bg-[#34363d]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className={`text-[12.5px] ${selected ? 'font-bold' : 'font-medium'}`}>
                      {eng.name}
                    </span>
                    <span className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                      {eng.badge ? 'Default • Fastest' : eng.id === 'mupdf' ? 'High fidelity' : 'Broad compat'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Memory & Performance */}
          <section className="space-y-2">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
              <Cpu className="h-3.5 w-3.5" />
              Memory &amp; Performance
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-[8px] bg-[#efece6] p-[3px] dark:bg-[#1b1c20]">
              {MEMORY_PROFILES.map((profile) => {
                const selected = settings.memoryProfile === profile.id;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => onUpdate({ memoryProfile: profile.id })}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-[6px] px-1.5 py-2 transition-all ${
                      selected
                        ? 'bg-white text-[var(--text-primary)] shadow-sm dark:bg-[#34363d]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className={`text-[12px] ${selected ? 'font-bold' : 'font-medium'}`}>
                      {profile.label}
                    </span>
                    <span className="mt-0.5 text-[9.5px] leading-tight text-[var(--text-muted)]">
                      {profile.detail}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
              Off-screen pages, thumbnails, and inactive PDF tabs are automatically unloaded from
              memory while keeping smooth scrolling active.
            </p>
          </section>

          {/* Reading Preferences */}
          <section className="space-y-1">
            <div className="mb-1 text-[12px] font-medium text-[var(--text-secondary)]">
              Reading Preferences
            </div>
            <button
              type="button"
              onClick={() => onUpdate({ continuousScroll: !settings.continuousScroll })}
              className="flex h-[36px] w-full cursor-pointer items-center justify-between rounded-md px-1.5 text-[13px] hover:bg-[var(--hover-bg)]"
            >
              <span className="flex items-center gap-2.5 text-[var(--text-primary)]">
                <ScrollText className="h-4 w-4 text-[var(--text-secondary)]" />
                Continuous Scroll
              </span>
              <span className="text-[12.5px] font-bold text-[var(--accent-text)]">
                {settings.continuousScroll ? 'On' : 'Off'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ dualPage: !settings.dualPage })}
              className="flex h-[36px] w-full cursor-pointer items-center justify-between rounded-md px-1.5 text-[13px] hover:bg-[var(--hover-bg)]"
            >
              <span className="flex items-center gap-2.5 text-[var(--text-primary)]">
                <BookOpen className="h-4 w-4 text-[var(--text-secondary)]" />
                Dual Page View
              </span>
              <span className="text-[12.5px] font-bold text-[var(--accent-text)]">
                {settings.dualPage ? 'On' : 'Off'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ invertPdfColors: !settings.invertPdfColors })}
              className="flex h-[36px] w-full cursor-pointer items-center justify-between rounded-md px-1.5 text-[13px] hover:bg-[var(--hover-bg)]"
            >
              <span className="flex items-center gap-2.5 text-[var(--text-primary)]">
                <Contrast className="h-4 w-4 text-[var(--text-secondary)]" />
                Inverted PDF Colors (Night)
              </span>
              <span className="text-[12.5px] font-bold text-[var(--accent-text)]">
                {settings.invertPdfColors ? 'On' : 'Off'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                onDone();
                onOpenBlueLight();
              }}
              className="flex h-[36px] w-full cursor-pointer items-center justify-between rounded-md px-1.5 text-[13px] hover:bg-[var(--hover-bg)]"
            >
              <span className="flex items-center gap-2.5 text-[var(--text-primary)]">
                <Eye className="h-4 w-4 text-[#f59e0b]" />
                Blue Light Filter
              </span>
              <span
                className={`text-[12.5px] font-bold tabular-nums ${
                  settings.blueLightEnabled ? 'text-[#f59e0b]' : 'text-[var(--text-muted)]'
                }`}
              >
                {settings.blueLightEnabled ? `${settings.blueLightWarmth}%` : 'Off'}
              </span>
            </button>
          </section>

          {/* About */}
          <section className="space-y-2">
            <div className="text-[12px] font-medium text-[var(--text-secondary)]">About</div>
            <div className="flex items-center justify-between rounded-[10px] border border-[var(--border-color)] bg-[#f7f4ef] px-3 py-2.5 dark:bg-[#1b1c20]">
              <div className="flex items-center gap-2.5">
                <img
                  src="/assets/aistudio/FINALIZE_LOGO_9f1e6f8b.png"
                  alt="Jelly Reader PDF Icon"
                  className="h-9 w-9 shrink-0 object-contain"
                />
                <div>
                  <div className="text-[13px] font-bold text-[var(--text-primary)]">
                    Jelly Reader
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    Multi-engine PDF reader · Rust &amp; Slint
                  </div>
                </div>
              </div>
              <span className="shrink-0 text-[12px] font-bold text-[var(--accent-text)] tabular-nums">
                Version 1.0.0
              </span>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex h-[56px] shrink-0 items-center justify-between border-t border-[var(--border-color)] px-5">
          <button
            type="button"
            onClick={() => {
              onDone();
              onOpenSource();
            }}
            className="cursor-pointer text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
          >
            Rust + Slint GitHub Project
          </button>
          <button
            type="button"
            onClick={onDone}
            className="h-[34px] cursor-pointer rounded-[7px] bg-[var(--accent)] px-5 text-[13px] font-bold text-white transition-colors hover:bg-[var(--accent-hover)]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
