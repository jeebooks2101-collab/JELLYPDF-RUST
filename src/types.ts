import type { PDFDocumentProxy } from 'pdfjs-dist';

export type EngineKind = 'zpdf' | 'mupdf' | 'pdfium';
export type ThemeMode = 'light' | 'dark';
export type ColorTheme = 'classic' | 'ember' | 'indigo' | 'emerald';
export type MemoryProfile = 'ultra-low' | 'balanced' | 'sharp';
export type BlueLightPreset = 'off' | 'soft' | 'reading' | 'amber' | 'night';
export type SidebarPane = 'thumbnails' | 'outline' | 'comments' | 'bookmarks' | 'attachments';

export interface OutlineEntry {
  title: string;
  page: number;
  depth: number;
}

export interface AttachmentItem {
  id: string;
  name: string;
  size: string;
  type: string;
  description: string;
}

export interface DocumentProperties {
  title: string;
  author: string;
  creator: string;
  pdfVersion: string;
  pageSize: string;
  fileSize: string;
  subject: string;
}

export interface SamplePageBlock {
  kind: 'cover' | 'heading' | 'subheading' | 'paragraph' | 'bullets' | 'table' | 'code' | 'callout' | 'diagram';
  title?: string;
  subtitle?: string;
  kicker?: string;
  body?: string;
  items?: string[];
  headers?: string[];
  rows?: string[][];
  meta?: string;
}

export interface SamplePageData {
  pageNumber: number;
  headerLeft: string;
  headerRight: string;
  blocks: SamplePageBlock[];
  searchText: string;
}

export interface DocumentTab {
  id: string;
  filename: string;
  source: 'sample' | 'pdf';
  currentPage: number;
  pageCount: number;
  zoom: number; // percentage, e.g., 100
  rotation: number; // 0, 90, 180, 270
  bookmarks: number[];
  outline: OutlineEntry[];
  attachments: AttachmentItem[];
  properties: DocumentProperties;
  samplePages?: SamplePageData[];
  pdfProxy?: PDFDocumentProxy;
  pageTexts?: string[];
}

export interface AppSettings {
  engine: EngineKind;
  themeMode: ThemeMode;
  colorTheme: ColorTheme;
  memoryProfile: MemoryProfile;
  unloadOffscreenPages: boolean;
  unloadUnusedThumbnails: boolean;
  unloadInactiveTabs: boolean;
  continuousScroll: boolean;
  dualPage: boolean;
  invertPdfColors: boolean;
  blueLightEnabled: boolean;
  blueLightPreset: BlueLightPreset;
  blueLightWarmth: number; // 0 - 100
  blueLightBrightness: number; // 50 - 100
  tintEntireWindow: boolean;
}

export const BLUE_LIGHT_PRESETS: Record<
  BlueLightPreset,
  { label: string; warmth: number; brightness: number }
> = {
  off: { label: 'Off', warmth: 0, brightness: 100 },
  soft: { label: 'Soft', warmth: 20, brightness: 96 },
  reading: { label: 'Reading', warmth: 45, brightness: 90 },
  amber: { label: 'Amber', warmth: 70, brightness: 84 },
  night: { label: 'Night', warmth: 90, brightness: 68 },
};

export const ENGINE_OPTIONS: {
  id: EngineKind;
  name: string;
  badge?: string;
  description: string;
}[] = [
  {
    id: 'zpdf',
    name: 'ZPDF',
    badge: 'Default',
    description: 'Default • Fastest tiled rasterizer',
  },
  {
    id: 'mupdf',
    name: 'MuPDF',
    description: 'High fidelity vector rendering',
  },
  {
    id: 'pdfium',
    name: 'PDFium',
    description: 'Broad standards compatibility',
  },
];

export const COLOR_THEMES: {
  id: ColorTheme;
  label: string;
  subtitle: string;
  swatch: string;
}[] = [
  { id: 'classic', label: 'Classic', subtitle: 'Clean slate & blue', swatch: '#3b82f6' },
  { id: 'ember', label: 'Ember', subtitle: 'Orange logo palette', swatch: '#f97316' },
  { id: 'indigo', label: 'Indigo', subtitle: 'Electric #635bff', swatch: '#635bff' },
  { id: 'emerald', label: 'Emerald', subtitle: 'Calm forest green', swatch: '#10b981' },
];

export const MEMORY_PROFILES: {
  id: MemoryProfile;
  label: string;
  detail: string;
}[] = [
  { id: 'ultra-low', label: 'Ultra-Low', detail: '1× DPR, minimal buffer' },
  { id: 'balanced', label: 'Balanced', detail: '1.5× DPR, <200 MB target' },
  { id: 'sharp', label: 'Sharp', detail: '2× DPR, wider preload' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  engine: 'zpdf',
  themeMode: 'light',
  colorTheme: 'classic',
  memoryProfile: 'balanced',
  unloadOffscreenPages: true,
  unloadUnusedThumbnails: true,
  unloadInactiveTabs: true,
  continuousScroll: true,
  dualPage: false,
  invertPdfColors: false,
  blueLightEnabled: true,
  blueLightPreset: 'soft',
  blueLightWarmth: 20,
  blueLightBrightness: 96,
  tintEntireWindow: true,
};
