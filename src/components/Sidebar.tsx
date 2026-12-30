import React from 'react';
import {
  Bookmark,
  BookmarkCheck,
  FileText,
  LayoutGrid,
  ListTree,
  Menu,
  MessageSquare,
  Paperclip,
  Plus,
  Trash2,
} from 'lucide-react';
import type { DocumentTab, SidebarPane } from '../types';
import { PageSheet } from './PageSheet';

interface SidebarProps {
  tab: DocumentTab | null;
  activePane: SidebarPane;
  invertColors: boolean;
  onChangePane: (pane: SidebarPane) => void;
  onJumpToPage: (page: number) => void;
  onToggleBookmark: (page: number) => void;
  onDownloadAttachment: (name: string) => void;
}

const PANES: { id: SidebarPane; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'thumbnails', label: 'Thumbnails', icon: LayoutGrid },
  { id: 'outline', label: 'Outline', icon: Menu },
  { id: 'comments', label: 'Comments & Notes', icon: MessageSquare },
  { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
  { id: 'attachments', label: 'Attachments', icon: Paperclip },
];

export const Sidebar: React.FC<SidebarProps> = ({
  tab,
  activePane,
  invertColors,
  onChangePane,
  onJumpToPage,
  onToggleBookmark,
  onDownloadAttachment,
}) => {
  return (
    <aside className="flex w-[204px] shrink-0 flex-col border-r border-[var(--border-color)] bg-[var(--chrome-bg)] select-none">
      {/* Main scroll area */}
      <div className="jr-scroll flex-1 overflow-y-auto px-2.5 py-2.5">
        {!tab ? (
          <div className="py-12 text-center text-[12px] text-[var(--text-muted)]">
            Open a document to browse pages.
          </div>
        ) : activePane === 'thumbnails' ? (
          <div className="flex flex-col items-center gap-2.5">
            {Array.from({ length: tab.pageCount }, (_, i) => i + 1).map((pageNum) => {
              const isCurrent = pageNum === tab.currentPage;
              const isBookmarked = tab.bookmarks.includes(pageNum);
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => onJumpToPage(pageNum)}
                  className={`group flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-[10px] p-2.5 transition-colors focus-visible:outline-none ${
                    isCurrent
                      ? 'bg-[var(--thumb-active-bg)]'
                      : 'hover:bg-[var(--hover-bg)]/70'
                  }`}
                >
                  <div className="relative overflow-hidden rounded-[2px] bg-white shadow-[0_1px_5px_rgba(0,0,0,0.16)] ring-1 ring-black/10">
                    <div className="pointer-events-none">
                      <PageSheet
                        tab={tab}
                        pageNumber={pageNum}
                        zoom={100}
                        rotation={tab.rotation}
                        invertColors={invertColors}
                        searchQuery=""
                        thumbnail
                      />
                    </div>
                    {isBookmarked && (
                      <div
                        className="absolute top-1 right-1 rounded bg-white/90 p-0.5 text-[var(--accent)] shadow-sm"
                        title="Bookmarked"
                      >
                        <BookmarkCheck className="h-3 w-3" />
                      </div>
                    )}
                  </div>
                  <span
                    className={`text-[11.5px] leading-none tabular-nums ${
                      isCurrent
                        ? 'font-bold text-[var(--accent-text)]'
                        : 'font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {pageNum}
                  </span>
                </button>
              );
            })}
          </div>
        ) : activePane === 'outline' ? (
          <div className="space-y-1 p-1">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
              <ListTree className="h-3.5 w-3.5" />
              Document Outline
            </div>
            {tab.outline.length === 0 ? (
              <div className="py-8 text-center text-[12px] text-[var(--text-secondary)]">
                No table of contents found in this PDF.
              </div>
            ) : (
              tab.outline.map((entry, i) => {
                const isActive = entry.page === tab.currentPage;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onJumpToPage(entry.page)}
                    className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-md py-1.5 pr-2 text-left text-[12px] transition-colors ${
                      isActive
                        ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--hover-bg)]'
                    }`}
                    style={{ paddingLeft: `${8 + entry.depth * 12}px` }}
                  >
                    <span className="truncate">{entry.title}</span>
                    <span className="shrink-0 text-[11px] text-[var(--text-muted)] tabular-nums">
                      {entry.page}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        ) : activePane === 'comments' ? (
          <div className="space-y-2 p-1">
            <div className="mb-2 text-[11px] font-semibold text-[var(--text-secondary)]">
              Comments & Annotations
            </div>
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--surface-bg)] p-2.5">
              <div className="text-[11px] font-semibold text-[var(--accent-text)]">Page 1 · Note</div>
              <p className="mt-1 text-[11.5px] leading-snug text-[var(--text-primary)]">
                Review architecture summary and ZPDF caching targets before shipping Windows 11 build.
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--surface-bg)] p-2.5">
              <div className="text-[11px] font-semibold text-[var(--accent-text)]">Page 2 · Highlight</div>
              <p className="mt-1 text-[11.5px] leading-snug text-[var(--text-secondary)]">
                LRU off-screen eviction keeps RAM below 200 MB under Balanced profile.
              </p>
            </div>
          </div>
        ) : activePane === 'bookmarks' ? (
          <div className="space-y-2 p-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">Bookmarks</span>
              <button
                type="button"
                onClick={() => onToggleBookmark(tab.currentPage)}
                className="flex cursor-pointer items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-soft)]"
              >
                <Plus className="h-3 w-3" />
                Add
              </button>
            </div>
            {tab.bookmarks.length === 0 ? (
              <div className="py-8 text-center text-[12px] text-[var(--text-secondary)]">
                No bookmarks yet.
              </div>
            ) : (
              [...tab.bookmarks]
                .sort((a, b) => a - b)
                .map((pageNum) => (
                  <div
                    key={pageNum}
                    className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[12px] transition-colors ${
                      pageNum === tab.currentPage
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--hover-bg)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onJumpToPage(pageNum)}
                      className="flex flex-1 cursor-pointer items-center gap-2 text-left"
                    >
                      <BookmarkCheck className="h-3.5 w-3.5 shrink-0" />
                      <span className="tabular-nums">Page {pageNum}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(pageNum)}
                      title="Remove bookmark"
                      aria-label={`Remove bookmark for page ${pageNum}`}
                      className="cursor-pointer rounded p-0.5 text-[var(--text-muted)] hover:bg-black/10 hover:text-[var(--text-primary)]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))
            )}
          </div>
        ) : (
          <div className="space-y-2 p-1">
            <div className="mb-2 text-[11px] font-semibold text-[var(--text-secondary)]">
              Attachments
            </div>
            {tab.attachments.length === 0 ? (
              <div className="py-8 text-center text-[12px] text-[var(--text-secondary)]">
                No embedded attachments.
              </div>
            ) : (
              tab.attachments.map((att) => (
                <div
                  key={att.id}
                  className="rounded-lg border border-[var(--border-color)] bg-[var(--surface-bg)] p-2.5"
                >
                  <div className="flex items-start gap-2">
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-semibold text-[var(--text-primary)]">
                        {att.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {att.type} · {att.size}
                      </div>
                      <button
                        type="button"
                        onClick={() => onDownloadAttachment(att.name)}
                        className="mt-1.5 cursor-pointer text-[11px] font-semibold text-[var(--accent-text)] hover:underline"
                      >
                        View source file
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Bottom 5-icon navigation switcher: Thumbnails, Outline, Comments, Bookmarks, Attachments */}
      <nav
        aria-label="Sidebar views"
        className="flex h-[44px] shrink-0 items-center justify-around border-t border-[var(--border-color)] bg-[var(--chrome-bg)] px-1.5"
      >
        {PANES.map(({ id, label, icon: Icon }) => {
          const isActive = activePane === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangePane(id)}
              title={label}
              aria-label={label}
              className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-[7px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                isActive
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-[15px] w-[15px]" />
            </button>
          );
        })}
      </nav>
    </aside>
  );
};
