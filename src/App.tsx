import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FilePlus2,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  ENGINE_OPTIONS,
  MEMORY_PROFILES,
  type AppSettings,
  type DocumentTab,
  type SidebarPane,
} from './types';
import { createInitialTabs } from './sampleDocs';
import { loadRealPdfFile } from './pdfLoader';
import { Toolbar } from './components/Toolbar';
import { Sidebar } from './components/Sidebar';
import { PageSheet } from './components/PageSheet';
import { BlueLightPopover } from './components/BlueLightPopover';
import { ViewMenu } from './components/ViewMenu';
import { SettingsModal } from './components/SettingsModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { PropertiesModal } from './components/PropertiesModal';
import { SourceModal } from './components/SourceModal';

const SETTINGS_KEY = 'jelly-reader-settings-v2';

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);
  const [tabs, setTabs] = useState<DocumentTab[]>(() => createInitialTabs());
  const [activeTabId, setActiveTabId] = useState<string>('tab-arch');

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarPane, setSidebarPane] = useState<SidebarPane>('thumbnails');
  const [panelOpen, setPanelOpen] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatchIdx, setSearchMatchIdx] = useState(0);

  const [tabMenuOpen, setTabMenuOpen] = useState(false);
  const [blueLightOpen, setBlueLightOpen] = useState(false);
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [presentationMode, setPresentationMode] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const canvasScrollRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const toastTimerRef = useRef<number | null>(null);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0] ?? null,
    [tabs, activeTabId]
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2000);
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        try {
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
      if (patch.engine) {
        const label = ENGINE_OPTIONS.find((e) => e.id === patch.engine)?.name ?? patch.engine;
        showToast(`Rendering engine set to ${label}`);
      }
    },
    [showToast]
  );

  // Sync light/dark class and accent theme attribute on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', settings.themeMode === 'dark');
    root.setAttribute('data-theme', settings.colorTheme);
  }, [settings.themeMode, settings.colorTheme]);

  // Helper to update the active tab
  const updateActiveTab = useCallback(
    (updater: (tab: DocumentTab) => DocumentTab) => {
      if (!activeTab) return;
      setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? updater(t) : t)));
    },
    [activeTab]
  );

  const jumpToPage = useCallback(
    (page: number) => {
      if (!activeTab) return;
      const clamped = Math.max(1, Math.min(activeTab.pageCount, page));
      updateActiveTab((t) => ({ ...t, currentPage: clamped }));
      if (settings.continuousScroll && !presentationMode) {
        const el = pageRefs.current[clamped];
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (canvasScrollRef.current) {
        canvasScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activeTab, updateActiveTab, settings.continuousScroll, presentationMode]
  );

  const handleCloseTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        const closing = prev.find((t) => t.id === id);
        if (closing?.pdfProxy) {
          void closing.pdfProxy.cleanup();
        }
        const next = prev.filter((t) => t.id !== id);
        if (id === activeTabId) {
          setActiveTabId(next[0]?.id ?? '');
        }
        return next;
      });
    },
    [activeTabId]
  );

  const handleNextTab = useCallback(() => {
    if (tabs.length <= 1 || !activeTab) return;
    const idx = tabs.findIndex((t) => t.id === activeTab.id);
    const next = tabs[(idx + 1) % tabs.length];
    setActiveTabId(next.id);
    showToast(next.filename);
  }, [tabs, activeTab, showToast]);

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFilesSelected = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const engineLabel =
        ENGINE_OPTIONS.find((e) => e.id === settings.engine)?.name ?? 'ZPDF';
      for (const file of Array.from(files)) {
        if (!file.name.toLowerCase().endsWith('.pdf')) {
          showToast('Please select a valid .pdf file');
          continue;
        }
        try {
          const newTab = await loadRealPdfFile(file, `${engineLabel} Engine`);
          setTabs((prev) => [...prev, newTab]);
          setActiveTabId(newTab.id);
          showToast(`Opened ${newTab.filename}`);
        } catch {
          showToast(`Could not read ${file.name}`);
        }
      }
    },
    [settings.engine, showToast]
  );

  const handleZoomBy = useCallback(
    (delta: number) => {
      if (!activeTab) return;
      updateActiveTab((t) => ({
        ...t,
        zoom: Math.max(40, Math.min(300, Math.round(t.zoom + delta))),
      }));
    },
    [activeTab, updateActiveTab]
  );

  const handleResetZoom = useCallback(() => {
    if (!activeTab) return;
    updateActiveTab((t) => ({ ...t, zoom: 100 }));
  }, [activeTab, updateActiveTab]);

  const handleFitWidth = useCallback(() => {
    if (!activeTab || !canvasScrollRef.current) return;
    const availableW = canvasScrollRef.current.clientWidth - 72;
    const divisor = settings.dualPage ? 2 : 1;
    const targetZoom = Math.max(
      50,
      Math.min(260, Math.floor((availableW / divisor / 612) * 100))
    );
    updateActiveTab((t) => ({ ...t, zoom: targetZoom }));
  }, [activeTab, settings.dualPage, updateActiveTab]);

  const handleFitPage = useCallback(() => {
    if (!activeTab || !canvasScrollRef.current) return;
    const availableH = canvasScrollRef.current.clientHeight - 56;
    const availableW = canvasScrollRef.current.clientWidth - 64;
    const zoomH = (availableH / 792) * 100;
    const zoomW = (availableW / (settings.dualPage ? 1244 : 612)) * 100;
    const targetZoom = Math.max(40, Math.min(240, Math.floor(Math.min(zoomH, zoomW))));
    updateActiveTab((t) => ({ ...t, zoom: targetZoom }));
  }, [activeTab, settings.dualPage, updateActiveTab]);

  const handleRotate = useCallback(() => {
    if (!activeTab) return;
    updateActiveTab((t) => ({ ...t, rotation: (t.rotation + 90) % 360 }));
  }, [activeTab, updateActiveTab]);

  const handleToggleBookmark = useCallback(
    (page: number) => {
      if (!activeTab) return;
      updateActiveTab((t) => {
        const exists = t.bookmarks.includes(page);
        return {
          ...t,
          bookmarks: exists
            ? t.bookmarks.filter((p) => p !== page)
            : [...t.bookmarks, page],
        };
      });
    },
    [activeTab, updateActiveTab]
  );

  // Search matches across the active document
  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !activeTab?.pageTexts) return [];
    const results: number[] = [];
    activeTab.pageTexts.forEach((text, i) => {
      if (text.toLowerCase().includes(q)) results.push(i + 1);
    });
    return results;
  }, [searchQuery, activeTab]);

  const goToSearchMatch = useCallback(
    (nextIdx: number) => {
      if (searchMatches.length === 0) return;
      const wrapped = ((nextIdx % searchMatches.length) + searchMatches.length) % searchMatches.length;
      setSearchMatchIdx(wrapped);
      jumpToPage(searchMatches[wrapped]);
    },
    [searchMatches, jumpToPage]
  );

  useEffect(() => {
    setSearchMatchIdx(0);
    if (searchQuery.trim() && searchMatches.length > 0) {
      jumpToPage(searchMatches[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  // Track visible page while continuously scrolling
  const handleCanvasScroll = useCallback(() => {
    if (!settings.continuousScroll || !activeTab || !canvasScrollRef.current) return;
    const containerTop = canvasScrollRef.current.getBoundingClientRect().top + 80;
    let closestPage = activeTab.currentPage;
    let smallestDist = Infinity;

    for (let p = 1; p <= activeTab.pageCount; p++) {
      const el = pageRefs.current[p];
      if (!el) continue;
      const dist = Math.abs(el.getBoundingClientRect().top - containerTop);
      if (dist < smallestDist) {
        smallestDist = dist;
        closestPage = p;
      }
    }
    if (closestPage !== activeTab.currentPage) {
      updateActiveTab((t) => ({ ...t, currentPage: closestPage }));
    }
  }, [settings.continuousScroll, activeTab, updateActiveTab]);

  // Complete keyboard shortcut bindings matching spec
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      const mod = e.ctrlKey || e.metaKey;

      if (e.key === 'Escape') {
        if (presentationMode) setPresentationMode(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (shortcutsOpen) setShortcutsOpen(false);
        else if (propertiesOpen) setPropertiesOpen(false);
        else if (sourceOpen) setSourceOpen(false);
        else if (blueLightOpen) setBlueLightOpen(false);
        else if (viewMenuOpen) setViewMenuOpen(false);
        else if (tabMenuOpen) setTabMenuOpen(false);
        else if (searchOpen) setSearchOpen(false);
        return;
      }

      if (e.key === 'F9') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
        return;
      }

      if (e.key === 'F5') {
        e.preventDefault();
        setPresentationMode((v) => !v);
        return;
      }

      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        openFilePicker();
        return;
      }

      if (mod && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSearchOpen(true);
        window.setTimeout(() => searchInputRef.current?.focus(), 20);
        return;
      }

      if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        updateSettings({
          blueLightEnabled: !settings.blueLightEnabled,
          blueLightPreset: !settings.blueLightEnabled
            ? settings.blueLightPreset === 'off'
              ? 'reading'
              : settings.blueLightPreset
            : 'off',
        });
        showToast(
          !settings.blueLightEnabled ? 'Blue Light Filter enabled' : 'Blue Light Filter off'
        );
        return;
      }

      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        const nextMode = settings.themeMode === 'dark' ? 'light' : 'dark';
        updateSettings({ themeMode: nextMode });
        return;
      }

      if (mod && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        updateSettings({ invertPdfColors: !settings.invertPdfColors });
        showToast(!settings.invertPdfColors ? 'PDF colors inverted' : 'Standard PDF colors');
        return;
      }

      if (mod && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        window.print();
        return;
      }

      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        handleZoomBy(15);
        return;
      }

      if (mod && (e.key === '-' || e.key === '_')) {
        e.preventDefault();
        handleZoomBy(-15);
        return;
      }

      if (mod && e.key === '0') {
        e.preventDefault();
        handleResetZoom();
        return;
      }

      if (mod && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        if (activeTab) handleCloseTab(activeTab.id);
        return;
      }

      if (mod && e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextTab();
        return;
      }

      if (isInput) return;

      if (e.key === 'j' || e.key === 'J' || e.key === 'PageDown') {
        if (activeTab) {
          e.preventDefault();
          jumpToPage(activeTab.currentPage + (settings.dualPage ? 2 : 1));
        }
      } else if (e.key === 'k' || e.key === 'K' || e.key === 'PageUp') {
        if (activeTab) {
          e.preventDefault();
          jumpToPage(activeTab.currentPage - (settings.dualPage ? 2 : 1));
        }
      } else if (e.key === 'Home') {
        e.preventDefault();
        jumpToPage(1);
      } else if (e.key === 'End' && activeTab) {
        e.preventDefault();
        jumpToPage(activeTab.pageCount);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    presentationMode,
    settingsOpen,
    shortcutsOpen,
    propertiesOpen,
    sourceOpen,
    blueLightOpen,
    viewMenuOpen,
    tabMenuOpen,
    searchOpen,
    settings,
    openFilePicker,
    updateSettings,
    handleZoomBy,
    handleResetZoom,
    handleCloseTab,
    handleNextTab,
    jumpToPage,
    showToast,
  ]);

  // Blue light tint & brightness computation
  const warmthOpacity = settings.blueLightEnabled
    ? Math.max(0, Math.min(0.42, (settings.blueLightWarmth / 100) * 0.36))
    : 0;
  const brightnessFilter = settings.blueLightEnabled
    ? `brightness(${settings.blueLightBrightness / 100})`
    : undefined;

  // Build visible page groupings for single vs dual-page mode
  const pageGroups = useMemo<number[][]>(() => {
    if (!activeTab) return [];
    const total = activeTab.pageCount;

    if (!settings.continuousScroll || presentationMode) {
      if (settings.dualPage) {
        const start = activeTab.currentPage % 2 === 0 ? activeTab.currentPage - 1 : activeTab.currentPage;
        const pair = [Math.max(1, start)];
        if (start + 1 <= total) pair.push(start + 1);
        return [pair];
      }
      return [[activeTab.currentPage]];
    }

    if (settings.dualPage) {
      const groups: number[][] = [];
      for (let i = 1; i <= total; i += 2) {
        groups.push(i + 1 <= total ? [i, i + 1] : [i]);
      }
      return groups;
    }

    return Array.from({ length: total }, (_, i) => [i + 1]);
  }, [activeTab, settings.continuousScroll, settings.dualPage, presentationMode]);

  const activeEngineLabel =
    ENGINE_OPTIONS.find((e) => e.id === settings.engine)?.name ?? 'ZPDF';
  const activeProfileLabel =
    MEMORY_PROFILES.find((p) => p.id === settings.memoryProfile)?.label ?? 'Balanced';

  return (
    <div
      className="relative flex h-screen w-screen flex-col overflow-hidden bg-[var(--canvas-bg)] text-[var(--text-primary)]"
      style={settings.tintEntireWindow ? { filter: brightnessFilter } : undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFilesSelected(e.dataTransfer.files);
      }}
    >
      {/* Hidden PDF File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Toolbar */}
      {!presentationMode && (
        <Toolbar
          tabs={tabs}
          activeTab={activeTab}
          searchOpen={searchOpen}
          sidebarOpen={sidebarOpen}
          outlineActive={sidebarPane === 'outline'}
          tabMenuOpen={tabMenuOpen}
          themeMode={settings.themeMode}
          blueLightEnabled={settings.blueLightEnabled}
          blueLightOpen={blueLightOpen}
          viewMenuOpen={viewMenuOpen}
          onToggleSearch={() => {
            setSearchOpen((v) => {
              const next = !v;
              if (next) window.setTimeout(() => searchInputRef.current?.focus(), 20);
              return next;
            });
          }}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          onToggleOutline={() => {
            if (sidebarOpen && sidebarPane === 'outline') {
              setSidebarOpen(false);
            } else {
              setSidebarOpen(true);
              setSidebarPane('outline');
            }
          }}
          onToggleTabMenu={() => {
            setBlueLightOpen(false);
            setViewMenuOpen(false);
            setTabMenuOpen((v) => !v);
          }}
          onSelectTab={(id) => setActiveTabId(id)}
          onCloseTab={handleCloseTab}
          onOpenPdf={openFilePicker}
          onJumpToPage={jumpToPage}
          onToggleTheme={() =>
            updateSettings({
              themeMode: settings.themeMode === 'dark' ? 'light' : 'dark',
            })
          }
          onToggleBlueLight={() => {
            setTabMenuOpen(false);
            setViewMenuOpen(false);
            setBlueLightOpen((v) => !v);
          }}
          onToggleViewMenu={() => {
            setTabMenuOpen(false);
            setBlueLightOpen(false);
            setViewMenuOpen((v) => !v);
          }}
          onOpenSettings={() => {
            setTabMenuOpen(false);
            setBlueLightOpen(false);
            setViewMenuOpen(false);
            setSettingsOpen(true);
          }}
        />
      )}

      {/* Collapsible Search Bar */}
      {searchOpen && !presentationMode && (
        <div className="z-20 flex h-11 shrink-0 items-center justify-center gap-2 border-b border-[var(--border-color)] bg-[var(--surface-bg)] px-4">
          <div className="flex w-full max-w-[460px] items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--chrome-bg)] px-2.5 py-1">
            <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  goToSearchMatch(searchMatchIdx + (e.shiftKey ? -1 : 1));
                }
              }}
              placeholder="Search text in document…"
              className="w-full bg-transparent text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            {searchQuery && (
              <span
                className="shrink-0 text-[11px] text-[var(--text-muted)] tabular-nums"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {searchMatches.length === 0
                  ? '0 / 0'
                  : `${searchMatchIdx + 1} / ${searchMatches.length}`}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={searchMatches.length === 0}
            onClick={() => goToSearchMatch(searchMatchIdx - 1)}
            aria-label="Previous match"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--hover-bg)] disabled:opacity-40"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={searchMatches.length === 0}
            onClick={() => goToSearchMatch(searchMatchIdx + 1)}
            aria-label="Next match"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--hover-bg)] disabled:opacity-40"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setSearchQuery('');
            }}
            aria-label="Close search"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--hover-bg)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Thumbnail Sidebar */}
        {sidebarOpen && !presentationMode && (
          <Sidebar
            tab={activeTab}
            activePane={sidebarPane}
            invertColors={settings.invertPdfColors}
            onChangePane={setSidebarPane}
            onJumpToPage={jumpToPage}
            onToggleBookmark={handleToggleBookmark}
            onDownloadAttachment={() => {
              setSourceOpen(true);
            }}
          />
        )}

        {/* PDF Canvas Viewport */}
        <main
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--canvas-bg)]"
          style={!settings.tintEntireWindow ? { filter: brightnessFilter } : undefined}
        >
          <div
            ref={canvasScrollRef}
            onScroll={handleCanvasScroll}
            className={`jr-scroll flex-1 overflow-auto ${
              presentationMode ? 'bg-[#0b0c0e] p-6' : 'px-6 py-7'
            }`}
          >
            {!activeTab ? (
              <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border-color)] bg-[var(--surface-bg)] text-[var(--text-secondary)]">
                  <FilePlus2 className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h1 className="text-[18px] font-bold tracking-tight text-[var(--text-primary)]">
                    Jelly Reader
                  </h1>
                  <p className="max-w-sm text-[13px] text-[var(--text-secondary)]">
                    Open a PDF from your computer or restore the built-in multi-tab documents.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={openFilePicker}
                    className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-[13px] font-semibold text-[var(--accent-contrast)] hover:opacity-90"
                  >
                    <Upload className="h-4 w-4" />
                    Open PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const restored = createInitialTabs();
                      setTabs(restored);
                      setActiveTabId(restored[0].id);
                    }}
                    className="rounded-lg border border-[var(--border-color)] bg-[var(--surface-bg)] px-4 py-2 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--hover-bg)]"
                  >
                    Restore Samples
                  </button>
                </div>
              </div>
            ) : (
              <div className="mx-auto flex min-h-full flex-col items-center gap-6 pb-14">
                {pageGroups.map((group, gIdx) => (
                  <div
                    key={`${activeTab.id}-${gIdx}-${group.join('-')}`}
                    className="flex items-start justify-center gap-5"
                  >
                    {group.map((pageNum) => (
                      <div
                        key={pageNum}
                        ref={(el) => {
                          pageRefs.current[pageNum] = el;
                        }}
                        className="shrink-0"
                      >
                        <PageSheet
                          tab={activeTab}
                          pageNumber={pageNum}
                          zoom={activeTab.zoom}
                          rotation={activeTab.rotation}
                          invertColors={settings.invertPdfColors}
                          searchQuery={searchQuery}
                        />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Canvas-only Blue Light Tint Overlay */}
          {!settings.tintEntireWindow && settings.blueLightEnabled && (
            <div
              className="pointer-events-none absolute inset-0 z-10"
              style={{
                backgroundColor: `rgba(255, 166, 62, ${warmthOpacity})`,
              }}
            />
          )}

          {/* Floating Presentation Controls */}
          {presentationMode && activeTab && (
            <div className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-white/15 bg-black/75 px-3 py-2 text-white backdrop-blur-md">
              <button
                type="button"
                onClick={() => jumpToPage(activeTab.currentPage - 1)}
                disabled={activeTab.currentPage <= 1}
                className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/15 disabled:opacity-35"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span
                className="min-w-[74px] text-center text-[12px] tabular-nums"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {activeTab.currentPage} / {activeTab.pageCount}
              </span>
              <button
                type="button"
                onClick={() => jumpToPage(activeTab.currentPage + 1)}
                disabled={activeTab.currentPage >= activeTab.pageCount}
                className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/15 disabled:opacity-35"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <div className="mx-1 h-4 w-px bg-white/20" />
              <button
                type="button"
                onClick={() => setPresentationMode(false)}
                className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium hover:bg-white/15"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                Exit
              </button>
            </div>
          )}

          {/* Floating Bottom-Right Vertically Stacked Circular Controls (matches screenshot) */}
          {!presentationMode && activeTab && (
            <div className="absolute right-5 bottom-5 z-20 flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleFitPage()}
                title="Fit View"
                aria-label="Fit View"
                className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-full bg-[#4a4845] text-white shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors hover:bg-[#3a3835] dark:bg-[#3f4045] dark:hover:bg-[#4e5057]"
              >
                <Maximize2 className="h-[16px] w-[16px]" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={() => handleZoomBy(15)}
                title="Zoom In (Ctrl++)"
                aria-label="Zoom In"
                className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-full bg-[#4a4845] text-white shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors hover:bg-[#3a3835] dark:bg-[#3f4045] dark:hover:bg-[#4e5057]"
              >
                <Plus className="h-[18px] w-[18px]" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={() => handleZoomBy(-15)}
                title="Zoom Out (Ctrl+-)"
                aria-label="Zoom Out"
                className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-full bg-[#4a4845] text-white shadow-[0_4px_14px_rgba(0,0,0,0.28)] transition-colors hover:bg-[#3a3835] dark:bg-[#3f4045] dark:hover:bg-[#4e5057]"
              >
                <Minus className="h-[18px] w-[18px]" strokeWidth={2} />
              </button>
            </div>
          )}
        </main>

        {/* Optional Right Document Panel */}
        {panelOpen && !presentationMode && activeTab && (
          <aside className="flex w-[240px] shrink-0 flex-col border-l border-[var(--border-color)] bg-[var(--chrome-bg)]">
            <div className="flex h-9 items-center justify-between border-b border-[var(--border-color)] px-3.5">
              <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                Document Details
              </span>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                aria-label="Close document panel"
                className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="jr-scroll flex-1 space-y-5 overflow-y-auto p-3.5 text-[12px]">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Current Page
                </div>
                <div className="flex items-center justify-between">
                  <span
                    className="font-medium text-[var(--text-primary)] tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    Page {activeTab.currentPage} of {activeTab.pageCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleBookmark(activeTab.currentPage)}
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--accent-text)] hover:bg-[var(--accent-soft)]"
                  >
                    {activeTab.bookmarks.includes(activeTab.currentPage) ? (
                      <>
                        <BookmarkCheck className="h-3.5 w-3.5" /> Saved
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-3.5 w-3.5" /> Bookmark
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--border-color)] pt-3.5">
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Reader Configuration
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Engine</span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {activeEngineLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Memory Profile</span>
                  <span className="font-medium text-[var(--text-primary)]">
                    {activeProfileLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Rotation</span>
                  <span
                    className="text-[var(--text-primary)] tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {activeTab.rotation}°
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-[var(--border-color)] pt-3.5">
                <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                  File Information
                </div>
                <div className="text-[var(--text-primary)] font-medium break-words">
                  {activeTab.properties.title}
                </div>
                <div className="text-[var(--text-secondary)]">{activeTab.properties.author}</div>
                <div
                  className="text-[11.5px] text-[var(--text-muted)] tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {activeTab.properties.pageSize} · {activeTab.properties.fileSize}
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--border-color)] pt-3.5">
                <button
                  type="button"
                  onClick={() => setPropertiesOpen(true)}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--surface-bg)] px-3 py-2 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--hover-bg)]"
                >
                  All Properties
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSourceOpen(true);
                  }}
                  className="w-full rounded-lg border border-[var(--border-color)] bg-[var(--surface-bg)] px-3 py-2 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--hover-bg)]"
                >
                  Rust + Slint Source
                </button>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Popovers & Modals */}
      {blueLightOpen && !presentationMode && (
        <BlueLightPopover
          settings={settings}
          onUpdate={updateSettings}
          onClose={() => setBlueLightOpen(false)}
        />
      )}

      {viewMenuOpen && !presentationMode && (
        <ViewMenu
          zoom={activeTab?.zoom ?? 100}
          continuous={settings.continuousScroll}
          dualPage={settings.dualPage}
          onRotate={handleRotate}
          onFitPage={handleFitPage}
          onFitWidth={handleFitWidth}
          onToggleContinuous={() =>
            updateSettings({ continuousScroll: !settings.continuousScroll })
          }
          onToggleDualPage={() => updateSettings({ dualPage: !settings.dualPage })}
          onPresentation={() => setPresentationMode(true)}
          onProperties={() => activeTab && setPropertiesOpen(true)}
          onShortcuts={() => setShortcutsOpen(true)}
          onOpenSource={() => {
            setSourceOpen(true);
          }}
          onClose={() => setViewMenuOpen(false)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onUpdate={updateSettings}
          onOpenBlueLight={() => setBlueLightOpen(true)}
          onOpenSource={() => {
            setSourceOpen(true);
          }}
          onDone={() => setSettingsOpen(false)}
        />
      )}

      {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}

      {propertiesOpen && activeTab && (
        <PropertiesModal
          tab={activeTab}
          activeEngine={settings.engine}
          onClose={() => setPropertiesOpen(false)}
        />
      )}

      {sourceOpen && (
        <SourceModal onClose={() => setSourceOpen(false)} />
      )}

      {/* Drag-and-drop overlay */}
      {isDragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[var(--accent)]/15 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[var(--accent)] bg-[var(--surface-bg)] px-10 py-8 shadow-xl">
            <Upload className="h-7 w-7 text-[var(--accent)]" />
            <span className="text-[15px] font-semibold text-[var(--text-primary)]">
              Drop PDF to open in Jelly Reader
            </span>
          </div>
        </div>
      )}

      {/* Entire-Window Blue Light Filter Warmth Overlay (click-through) */}
      {settings.tintEntireWindow && settings.blueLightEnabled && (
        <div
          className="pointer-events-none fixed inset-0 z-[60]"
          style={{
            backgroundColor: `rgba(255, 166, 62, ${warmthOpacity})`,
          }}
        />
      )}

      {/* Subtle transient feedback toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-lg border border-[var(--border-color)] bg-[var(--surface-bg)] px-3.5 py-2 text-[12px] font-medium text-[var(--text-primary)] shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
