import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Eye,
  FilePlus2,
  FileText,
  Menu,
  Moon,
  MoreVertical,
  PanelLeft,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import type { DocumentTab, ThemeMode } from '../types';

interface ToolbarProps {
  tabs: DocumentTab[];
  activeTab: DocumentTab | null;
  searchOpen: boolean;
  sidebarOpen: boolean;
  outlineActive: boolean;
  tabMenuOpen: boolean;
  themeMode: ThemeMode;
  blueLightEnabled: boolean;
  blueLightOpen: boolean;
  viewMenuOpen: boolean;
  onToggleSearch: () => void;
  onToggleSidebar: () => void;
  onToggleOutline: () => void;
  onToggleTabMenu: () => void;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onOpenPdf: () => void;
  onJumpToPage: (page: number) => void;
  onToggleTheme: () => void;
  onToggleBlueLight: () => void;
  onToggleViewMenu: () => void;
  onOpenSettings: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  tabs,
  activeTab,
  searchOpen,
  sidebarOpen,
  outlineActive,
  tabMenuOpen,
  themeMode,
  blueLightEnabled,
  blueLightOpen,
  viewMenuOpen,
  onToggleSearch,
  onToggleSidebar,
  onToggleOutline,
  onToggleTabMenu,
  onSelectTab,
  onCloseTab,
  onOpenPdf,
  onJumpToPage,
  onToggleTheme,
  onToggleBlueLight,
  onToggleViewMenu,
  onOpenSettings,
}) => {
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const [pageInput, setPageInput] = useState(String(activeTab?.currentPage ?? 1));

  useEffect(() => {
    setPageInput(String(activeTab?.currentPage ?? 1));
  }, [activeTab?.currentPage, activeTab?.id]);

  useEffect(() => {
    if (!tabMenuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        onToggleTabMenu();
      }
    };
    window.addEventListener('mousedown', handleClick);
    return () => window.removeEventListener('mousedown', handleClick);
  }, [tabMenuOpen, onToggleTabMenu]);

  const commitPage = () => {
    if (!activeTab) return;
    const parsed = parseInt(pageInput, 10);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(1, Math.min(activeTab.pageCount, parsed));
      onJumpToPage(clamped);
      setPageInput(String(clamped));
    } else {
      setPageInput(String(activeTab.currentPage));
    }
  };

  const iconBtnClass = (active = false) =>
    `flex h-[30px] w-[30px] shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
      active
        ? 'bg-[var(--elevated-bg)] text-[var(--text-primary)]'
        : 'text-[var(--text-primary)]/80 hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)]'
    }`;

  return (
    <header className="relative z-30 flex h-[44px] shrink-0 items-center justify-between gap-2 border-b border-[var(--border-color)] bg-[var(--chrome-bg)] px-2.5 select-none">
      {/* Left zone: Search, Purple JellyReader Logo, Outline, Divider, Sidebar Toggle, Open PDF */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onToggleSearch}
          title="Find text in document (Ctrl+F)"
          aria-label="Search within PDF"
          className={iconBtnClass(searchOpen)}
        >
          <Search className="h-[15px] w-[15px]" strokeWidth={1.9} />
        </button>

        <img
          src="/assets/aistudio/image_c5ac06d7.png"
          alt="Jelly Reader"
          title="Jelly Reader"
          className="mx-0.5 h-[26px] w-[26px] shrink-0 object-contain"
        />

        <button
          type="button"
          onClick={onToggleOutline}
          title="Toggle Document Outline"
          aria-label="Toggle Document Outline"
          className={iconBtnClass(sidebarOpen && outlineActive)}
        >
          <Menu className="h-[16px] w-[16px]" strokeWidth={1.9} />
        </button>

        <div className="mx-1 h-4 w-px bg-[var(--border-color)]" />

        <button
          type="button"
          onClick={onToggleSidebar}
          title="Toggle left sidebar (F9)"
          aria-label="Toggle Left Sidebar"
          className={iconBtnClass(sidebarOpen)}
        >
          <PanelLeft className="h-[16px] w-[16px]" strokeWidth={1.9} />
        </button>

        <button
          type="button"
          onClick={onOpenPdf}
          title="Open PDF file (Ctrl+O)"
          aria-label="Open PDF file"
          className={iconBtnClass(false)}
        >
          <FilePlus2 className="h-[16px] w-[16px]" strokeWidth={1.85} />
        </button>
      </div>

      {/* Center zone: Active PDF Filename + (N) + Chevron & Multi-Tab Dropdown */}
      <div ref={dropdownRef} className="relative flex min-w-0 flex-1 justify-center">
        <button
          type="button"
          onClick={onToggleTabMenu}
          title="Switch between open PDF tabs"
          className={`flex h-[30px] max-w-[520px] cursor-pointer items-center gap-1.5 rounded-[7px] px-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
            tabMenuOpen
              ? 'bg-[var(--elevated-bg)]'
              : 'hover:bg-[var(--hover-bg)]'
          }`}
        >
          <span className="truncate text-[12.5px] font-bold text-[var(--text-primary)] whitespace-nowrap">
            {activeTab ? activeTab.filename : 'Jelly Reader'}
          </span>
          {activeTab && tabs.length > 1 && (
            <span className="shrink-0 text-[12px] font-medium text-[var(--text-secondary)] tabular-nums">
              ({tabs.length})
            </span>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)] transition-transform ${
              tabMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {tabMenuOpen && (
          <div className="absolute top-[38px] left-1/2 z-50 w-[348px] max-w-[calc(100vw-24px)] -translate-x-1/2 overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--surface-bg)] shadow-[0_14px_38px_rgba(0,0,0,0.2)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.6)]">
            <div className="flex items-center justify-between px-3.5 pt-2.5 pb-1.5">
              <span className="text-[12px] font-medium text-[var(--text-secondary)]">
                Open PDF Tabs ({tabs.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  onToggleTabMenu();
                  onOpenPdf();
                }}
                className="flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-soft)] whitespace-nowrap shrink-0"
              >
                + Open PDF
              </button>
            </div>
            <div className="jr-scroll max-h-[280px] overflow-y-auto p-1.5 pt-0.5">
              {tabs.length === 0 ? (
                <div className="px-3 py-6 text-center text-[12px] text-[var(--text-secondary)]">
                  No PDFs open. Click + Open PDF to add one.
                </div>
              ) : (
                tabs.map((tab) => {
                  const isActive = tab.id === activeTab?.id;
                  return (
                    <div
                      key={tab.id}
                      className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors ${
                        isActive
                          ? 'bg-[var(--elevated-bg)]'
                          : 'hover:bg-[var(--hover-bg)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab(tab.id);
                          onToggleTabMenu();
                        }}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                      >
                        {isActive ? (
                          <Check className="h-4 w-4 shrink-0 text-[var(--accent-text)]" strokeWidth={2.5} />
                        ) : (
                          <FileText className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.75} />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[12.5px] font-semibold text-[var(--text-primary)]">
                            {tab.filename}
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                            Page {tab.currentPage} of {tab.pageCount}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCloseTab(tab.id);
                        }}
                        title={`Close ${tab.filename}`}
                        aria-label={`Close ${tab.filename}`}
                        className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-black/10 hover:text-[var(--text-primary)] dark:hover:bg-white/10"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right zone: [ 1 ] of 4 | Moon/Sun | Amber Eye Filter | Vertical More (⋮) | Settings */}
      <div className="flex shrink-0 items-center gap-1">
        {activeTab && (
          <div className="mr-1.5 flex items-center gap-1.5">
            <input
              type="text"
              inputMode="numeric"
              aria-label="Current page number"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ''))}
              onBlur={commitPage}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitPage();
                  (e.target as HTMLInputElement).blur();
                }
              }}
              className="h-[28px] w-[42px] rounded-md bg-[var(--elevated-bg)] px-2 text-right text-[12.5px] font-semibold text-[var(--text-primary)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <span className="text-[12.5px] text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
              of {activeTab.pageCount}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          title={
            themeMode === 'dark'
              ? 'Switch to Light Mode (Ctrl+D)'
              : 'Switch to Dark Mode (Ctrl+D)'
          }
          aria-label="Toggle Light or Dark Mode"
          className={iconBtnClass(false)}
        >
          {themeMode === 'dark' ? (
            <Sun className="h-[16px] w-[16px]" strokeWidth={1.9} />
          ) : (
            <Moon className="h-[15px] w-[15px]" strokeWidth={1.9} />
          )}
        </button>

        {/* Blue Light Filter Eye button — amber highlight when active */}
        <button
          type="button"
          onClick={onToggleBlueLight}
          title="Blue Light Filter (Ctrl+B)"
          aria-label="Blue Light Filter"
          className={`flex h-[30px] w-[30px] shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
            blueLightEnabled
              ? 'bg-[#f6c96c] text-[#92400e] dark:bg-[#4c3d1e] dark:text-[#f59e0b]'
              : blueLightOpen
              ? 'bg-[var(--elevated-bg)] text-[var(--text-primary)]'
              : 'text-[var(--text-primary)]/80 hover:bg-[var(--hover-bg)]'
          }`}
        >
          <Eye className="h-[16px] w-[16px]" strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={onToggleViewMenu}
          title="View options"
          aria-label="More Actions"
          className={iconBtnClass(viewMenuOpen)}
        >
          <MoreVertical className="h-[16px] w-[16px]" strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Settings"
          aria-label="Settings"
          className={iconBtnClass(false)}
        >
          <Settings className="h-[16px] w-[16px]" strokeWidth={1.85} />
        </button>
      </div>
    </header>
  );
};
