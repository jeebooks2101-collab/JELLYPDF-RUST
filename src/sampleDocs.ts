import type { DocumentTab, SamplePageData } from './types';

function makeSearchText(page: Omit<SamplePageData, 'searchText'>): string {
  const parts: string[] = [page.headerLeft, page.headerRight];
  for (const b of page.blocks) {
    if (b.kicker) parts.push(b.kicker);
    if (b.title) parts.push(b.title);
    if (b.subtitle) parts.push(b.subtitle);
    if (b.body) parts.push(b.body);
    if (b.meta) parts.push(b.meta);
    if (b.items) parts.push(...b.items);
    if (b.headers) parts.push(...b.headers);
    if (b.rows) parts.push(...b.rows.flat());
  }
  return parts.join(' ');
}

function finalizePages(raw: Omit<SamplePageData, 'searchText'>[]): SamplePageData[] {
  return raw.map((p) => ({ ...p, searchText: makeSearchText(p) }));
}

const ARCH_PAGES = finalizePages([
  {
    pageNumber: 1,
    headerLeft: 'Jelly Reader Specification',
    headerRight: 'Architecture Manual',
    blocks: [
      {
        kind: 'cover',
        kicker: 'Technical Monograph · Rust & Slint',
        title: 'Jelly Reader Architecture & Multi-Engine Caching',
        subtitle: 'Designing a smooth, low-latency desktop PDF reader using trait-based backends (ZPDF, MuPDF, PDFium) and declarative Slint UI chrome.',
        meta: 'Default Engine: ZPDF  ·  UI Framework: Slint 1.9  ·  Edition 2021',
      },
      {
        kind: 'callout',
        title: 'Mission Statement',
        body: 'Deliver an effortless, flicker-free reading experience with instant page turns, predictable RAM consumption, and eye-comfort controls including full-window blue light filtering and inverted night rendering.',
      },
    ],
  },
  {
    pageNumber: 2,
    headerLeft: 'Jelly Reader Specification',
    headerRight: '1. Engine Abstraction',
    blocks: [
      { kind: 'heading', title: '1. Pluggable Rendering Engines' },
      {
        kind: 'paragraph',
        body: 'Every PDF rendering backend implements the uniform PdfEngine trait in src/engine.rs. This isolates parsing, outline extraction, text search, and RGBA8 rasterization from the Slint UI thread so switching engines never requires restarting the application.',
      },
      {
        kind: 'table',
        headers: ['Engine', 'Default', 'Strength', 'Cargo Feature'],
        rows: [
          ['ZPDF', 'Yes', 'Fast tiled rasterization & low overhead', 'engine-zpdf'],
          ['MuPDF', 'No', 'Precision CJK, math & vector typesetting', 'engine-mupdf'],
          ['PDFium', 'No', 'Broad compatibility & form rendering', 'engine-pdfium'],
        ],
      },
      { kind: 'subheading', title: 'Runtime Hot-Swapping' },
      {
        kind: 'paragraph',
        body: 'When a reader switches rendering backends inside Settings, PageCache clears only bitmaps stamped with the outgoing EngineKind and keeps document tabs, scroll position, bookmarks, and outline intact.',
      },
    ],
  },
  {
    pageNumber: 3,
    headerLeft: 'Jelly Reader Specification',
    headerRight: '2. LRU Page Cache',
    blocks: [
      { kind: 'heading', title: '2. Smooth Scrolling & Memory Budgeting' },
      {
        kind: 'paragraph',
        body: 'Rendering lag happens when the UI thread waits for a page rasterizer while scrolling quickly. Jelly Reader eliminates stalls with a keyed LRU cache storing pages by (tab_id, page_index, zoom_bucket, rotation_deg, invert_colors, engine).',
      },
      {
        kind: 'code',
        title: 'src/cache.rs — Key Structure',
        body: `pub struct PageCacheKey {\n    pub tab_id: u64,\n    pub page_index: usize,\n    pub zoom_bucket: u16,\n    pub rotation_deg: i32,\n    pub invert_colors: bool,\n    pub engine: EngineKind,\n}`,
      },
      {
        kind: 'table',
        headers: ['Profile', 'Max Pages', 'Max Thumbnails', 'Memory Budget'],
        rows: [
          ['Ultra-Low', '8 pages', '24 thumbnails', '32 MB'],
          ['Balanced', '24 pages', '96 thumbnails', '128 MB'],
          ['Sharp', '64 pages', '256 thumbnails', '384 MB'],
        ],
      },
      {
        kind: 'bullets',
        title: 'Automatic Reclamation Policies',
        items: [
          'Evict off-screen pages outside the active viewport plus a ±2 page prefetch margin.',
          'Release unused thumbnail bitmaps when the sidebar is collapsed or scrolled away.',
          'Unload rasterized pages and thumbnails belonging to inactive background tabs.',
        ],
      },
    ],
  },
  {
    pageNumber: 4,
    headerLeft: 'Jelly Reader Specification',
    headerRight: '3. Prefetch Pipeline',
    blocks: [
      { kind: 'heading', title: '3. Asynchronous Prefetch Window' },
      {
        kind: 'paragraph',
        body: 'On every page change, scroll threshold, or zoom step, a lightweight background worker prioritizes the currently visible spread first, followed by adjacent pages N+1 and N−1, and finally N+2.',
      },
      {
        kind: 'diagram',
        title: 'Render & Presentation Pipeline',
        items: ['Document File', 'PdfEngine Trait', 'LRU PageCache', 'Slint Image Buffer', 'Warmth Overlay'],
      },
      {
        kind: 'paragraph',
        body: 'Because Slint composites textures on the GPU, updating the blue light warmth slider or toggling Tint Entire Window costs zero page re-renders.',
      },
    ],
  },
  {
    pageNumber: 5,
    headerLeft: 'Jelly Reader Specification',
    headerRight: '4. Multi-Tab Model',
    blocks: [
      { kind: 'heading', title: '4. Multi-Tab Document Switching' },
      {
        kind: 'paragraph',
        body: 'Instead of crowding the top bar with narrow overflowing tabs, Jelly Reader centers a single compact filename switcher displaying the active document, total open tabs, and current page index.',
      },
      {
        kind: 'bullets',
        items: [
          'Click the centered filename pill or press Ctrl+Right to cycle open documents.',
          'Each tab remembers its own page number, zoom level, rotation, and bookmarks.',
          'Close the current tab at any time with Ctrl+W without losing other open PDFs.',
        ],
      },
    ],
  },
  {
    pageNumber: 6,
    headerLeft: 'Jelly Reader Specification',
    headerRight: '5. Blue Light Filter',
    blocks: [
      { kind: 'heading', title: '5. Eye-Comfort Optical Controls' },
      {
        kind: 'paragraph',
        body: 'Long reading sessions strain the eyes under cold high-luminance displays. The Blue Light Filter popover (Ctrl+B) provides five calibrated presets alongside continuous warmth and brightness controls.',
      },
      {
        kind: 'table',
        headers: ['Preset', 'Warmth', 'Brightness', 'Recommended Use'],
        rows: [
          ['Off', '0%', '100%', 'Color-critical proofing & daylight'],
          ['Soft', '24%', '96%', 'Late afternoon office reading'],
          ['Reading', '48%', '90%', 'Extended indoor prose & papers'],
          ['Amber', '72%', '83%', 'Evening low-ambient study'],
          ['Night', '92%', '68%', 'Dark room reading with dim display'],
        ],
      },
    ],
  },
  {
    pageNumber: 7,
    headerLeft: 'Jelly Reader Specification',
    headerRight: '6. Theme System',
    blocks: [
      { kind: 'heading', title: '6. Dual Chrome & Accent Themes' },
      {
        kind: 'paragraph',
        body: 'Jelly Reader separates interface chrome brightness (Light Mode vs. Dark Mode, toggled with Ctrl+D) from the accent color theme (Classic, Ember, Indigo, Emerald) and document page inversion (Ctrl+I).',
      },
      {
        kind: 'bullets',
        items: [
          'Classic: crisp slate neutrals tailored for distraction-free focus.',
          'Ember: warm burnt orange accents complementing sepia and amber filters.',
          'Indigo: cool editorial blue-violet highlights for technical manuals.',
          'Emerald: calm deep green accents for long-form research reading.',
        ],
      },
    ],
  },
  {
    pageNumber: 8,
    headerLeft: 'Jelly Reader Specification',
    headerRight: '7. Keyboard Navigation',
    blocks: [
      { kind: 'heading', title: '7. Keyboard-First Workflow' },
      {
        kind: 'paragraph',
        body: 'Every core action maps directly to a fast keyboard shortcut captured inside the root Slint FocusScope. Press Ctrl+O to open a file, F9 to hide the sidebar, F5 for Presentation Mode, or J / K to step through pages effortlessly.',
      },
      {
        kind: 'callout',
        title: 'Quick Tip',
        body: 'Combine F9 (hide sidebar), Ctrl+D (dark chrome), Ctrl+I (invert PDF page colors), and F5 (presentation mode) for zero-distraction nocturnal study.',
      },
    ],
  },
]);

const SLINT_PAGES = finalizePages([
  {
    pageNumber: 1,
    headerLeft: 'Slint UI Design Guide',
    headerRight: 'Component Spec',
    blocks: [
      {
        kind: 'cover',
        kicker: 'UI & Interaction Specification',
        title: 'Jelly Reader Interface in Declarative Slint',
        subtitle: 'Exact spatial layout for the top toolbar, centered tab switcher, 5-pane sidebar, floating zoom dock, and modal dialogs.',
        meta: '8 Slint Modules  ·  Light & Dark Chrome  ·  Responsive Split View',
      },
    ],
  },
  {
    pageNumber: 2,
    headerLeft: 'Slint UI Design Guide',
    headerRight: 'Toolbar Anatomy',
    blocks: [
      { kind: 'heading', title: 'Top Toolbar Layout (46px Height)' },
      {
        kind: 'paragraph',
        body: 'The top toolbar keeps all reading controls in a single 46-pixel horizontal bar divided into left navigation toggles, a centered multi-tab filename dropdown, and right appearance/utility icons.',
      },
      {
        kind: 'bullets',
        items: [
          'Left: Search (Ctrl+F), Left Sidebar Toggle (F9), Document Outline, Secondary Panel Toggle.',
          'Center: Active filename, open tab count, current page position, dropdown switcher.',
          'Right: Page counter, Light/Dark toggle (Ctrl+D), Blue Light Filter (Ctrl+B), Overflow Menu, Settings Gear.',
        ],
      },
    ],
  },
  {
    pageNumber: 3,
    headerLeft: 'Slint UI Design Guide',
    headerRight: 'Sidebar & Dock',
    blocks: [
      { kind: 'heading', title: 'Left Sidebar & Bottom Switcher' },
      {
        kind: 'paragraph',
        body: 'Anchored at 232px wide, the sidebar renders scaled page thumbnails with page numbers directly below each frame. A clean 5-icon footer switches between Thumbnails, Document Outline, Pages, Bookmarks, and Attachments.',
      },
      { kind: 'subheading', title: 'Floating Bottom-Right Zoom Dock' },
      {
        kind: 'paragraph',
        body: 'To keep the reading surface uncluttered, Fit View / Fullscreen, Zoom Out (−), and Zoom In (+) hover inside a single subtle dock pinned 20px from the bottom-right corner of the canvas.',
      },
    ],
  },
  {
    pageNumber: 4,
    headerLeft: 'Slint UI Design Guide',
    headerRight: 'Dialogs & Popovers',
    blocks: [
      { kind: 'heading', title: 'Settings, View Menu & Shortcuts' },
      {
        kind: 'table',
        headers: ['Component', 'Slint File', 'Trigger'],
        rows: [
          ['Blue Light Popover', 'ui/blue_light_popover.slint', 'Ctrl+B or Sun/Filter icon'],
          ['More Actions Menu', 'ui/view_menu.slint', 'Overflow (⋯) button'],
          ['Settings Modal', 'ui/settings_modal.slint', 'Gear icon'],
          ['Shortcuts Modal', 'ui/shortcuts_modal.slint', 'View Menu → Shortcuts'],
        ],
      },
    ],
  },
  {
    pageNumber: 5,
    headerLeft: 'Slint UI Design Guide',
    headerRight: 'Release Checklist',
    blocks: [
      { kind: 'heading', title: 'Verification & Build Targets' },
      {
        kind: 'code',
        title: 'Cargo Build Commands',
        body: `# Default build with ZPDF backend\ncargo run --release\n\n# Enable native MuPDF and PDFium backends\ncargo run --release --features "engine-mupdf,engine-pdfium"`,
      },
      {
        kind: 'paragraph',
        body: 'LTO is enabled in release builds along with single codegen-unit optimization and symbol stripping to keep the desktop binary fast and compact.',
      },
    ],
  },
]);

const TYPO_PAGES = finalizePages([
  {
    pageNumber: 1,
    headerLeft: 'Field Guide to Typography',
    headerRight: 'Reading Comfort',
    blocks: [
      {
        kind: 'cover',
        kicker: 'Editorial Reference',
        title: 'Designing Comfortable Digital Reading Surfaces',
        subtitle: 'Notes on contrast ratios, optical paper tinting, line measure, and page spacing for multi-hour PDF reading.',
        meta: '4 Pages  ·  Sample Reading Document',
      },
    ],
  },
  {
    pageNumber: 2,
    headerLeft: 'Field Guide to Typography',
    headerRight: 'Measure & Leading',
    blocks: [
      { kind: 'heading', title: 'Optimal Measure and Line Height' },
      {
        kind: 'paragraph',
        body: 'Comfortable reading rarely benefits from edge-to-edge lines. Most readers track smoothly across 60 to 75 characters per line, aided by a line height between 1.45 and 1.65 times the body size.',
      },
      {
        kind: 'paragraph',
        body: 'When inspecting wide academic layouts or dual-page spreads, switching to Fit Width or rotating landscape figures 90 degrees keeps dense tables legible without excessive panning.',
      },
    ],
  },
  {
    pageNumber: 3,
    headerLeft: 'Field Guide to Typography',
    headerRight: 'Contrast & Night Mode',
    blocks: [
      { kind: 'heading', title: 'Avoiding Glare After Sunset' },
      {
        kind: 'paragraph',
        body: 'Pure black text on pure white paper works beautifully in bright daylight. At night, lowering luminance through the Blue Light Brightness slider and shifting white toward amber dramatically softens harsh screen contrast.',
      },
      {
        kind: 'bullets',
        items: [
          'Use Soft or Reading presets when room lighting is warm incandescent.',
          'Enable Invert PDF Colors alongside Dark Chrome for low-glare reading in bed.',
          'Reset back to Off (100% brightness) whenever inspecting photographic proofs.',
        ],
      },
    ],
  },
  {
    pageNumber: 4,
    headerLeft: 'Field Guide to Typography',
    headerRight: 'Dual-Page Spreads',
    blocks: [
      { kind: 'heading', title: 'When to Enable Dual-Page View' },
      {
        kind: 'paragraph',
        body: 'Dual-page spreads excel on wide monitors for books, annual reports, slide handouts, and architectural plans where facing pages carry cross-referenced footnotes or comparative charts.',
      },
    ],
  },
]);

export function createInitialTabs(): DocumentTab[] {
  return [
    {
      id: 'tab-arch',
      filename: 'Jelly_Reader_Architecture.pdf',
      source: 'sample',
      currentPage: 1,
      pageCount: ARCH_PAGES.length,
      zoom: 100,
      rotation: 0,
      bookmarks: [1, 3, 6],
      outline: [
        { title: 'Cover & Mission', page: 1, depth: 0 },
        { title: '1. Pluggable Rendering Engines', page: 2, depth: 0 },
        { title: 'Runtime Hot-Swapping', page: 2, depth: 1 },
        { title: '2. LRU Page Cache', page: 3, depth: 0 },
        { title: 'Automatic Reclamation Policies', page: 3, depth: 1 },
        { title: '3. Asynchronous Prefetch Window', page: 4, depth: 0 },
        { title: '4. Multi-Tab Document Switching', page: 5, depth: 0 },
        { title: '5. Blue Light Filter', page: 6, depth: 0 },
        { title: '6. Dual Chrome & Accent Themes', page: 7, depth: 0 },
        { title: '7. Keyboard-First Workflow', page: 8, depth: 0 },
      ],
      attachments: [
        {
          id: 'att-1',
          name: 'Cargo.toml',
          size: '0.6 KB',
          type: 'TOML Manifest',
          description: 'Rust crate dependencies and ZPDF/MuPDF/PDFium feature flags.',
        },
        {
          id: 'att-2',
          name: 'cache_profiles.json',
          size: '1.2 KB',
          type: 'Configuration',
          description: 'Budget presets for Ultra-Low, Balanced, and Sharp caching.',
        },
      ],
      properties: {
        title: 'Jelly Reader Architecture & Multi-Engine Caching',
        author: 'Jelly Reader Core Team',
        creator: 'ZPDF Engine',
        pdfVersion: '1.7',
        pageSize: '612 × 792 pt (US Letter)',
        fileSize: '428 KB',
        subject: 'Rust + Slint multi-engine desktop PDF architecture',
      },
      samplePages: ARCH_PAGES,
      pageTexts: ARCH_PAGES.map((p) => p.searchText),
    },
    {
      id: 'tab-slint',
      filename: 'Rust_Slint_UI_Specification.pdf',
      source: 'sample',
      currentPage: 1,
      pageCount: SLINT_PAGES.length,
      zoom: 100,
      rotation: 0,
      bookmarks: [2],
      outline: [
        { title: 'Interface Overview', page: 1, depth: 0 },
        { title: 'Top Toolbar Layout', page: 2, depth: 0 },
        { title: 'Left Sidebar & Bottom Switcher', page: 3, depth: 0 },
        { title: 'Floating Zoom Dock', page: 3, depth: 1 },
        { title: 'Settings, View Menu & Shortcuts', page: 4, depth: 0 },
        { title: 'Release Checklist', page: 5, depth: 0 },
      ],
      attachments: [
        {
          id: 'att-3',
          name: 'app.slint',
          size: '4.1 KB',
          type: 'Slint UI',
          description: 'Root declarative window and FocusScope keyboard handler.',
        },
      ],
      properties: {
        title: 'Jelly Reader Interface in Declarative Slint',
        author: 'UI Systems Group',
        creator: 'ZPDF Engine',
        pdfVersion: '1.7',
        pageSize: '612 × 792 pt (US Letter)',
        fileSize: '214 KB',
        subject: 'Slint UI component specification',
      },
      samplePages: SLINT_PAGES,
      pageTexts: SLINT_PAGES.map((p) => p.searchText),
    },
    {
      id: 'tab-typo',
      filename: 'Field_Guide_to_Typography.pdf',
      source: 'sample',
      currentPage: 1,
      pageCount: TYPO_PAGES.length,
      zoom: 100,
      rotation: 0,
      bookmarks: [3],
      outline: [
        { title: 'Title Page', page: 1, depth: 0 },
        { title: 'Measure & Line Height', page: 2, depth: 0 },
        { title: 'Avoiding Glare After Sunset', page: 3, depth: 0 },
        { title: 'When to Enable Dual-Page View', page: 4, depth: 0 },
      ],
      attachments: [],
      properties: {
        title: 'Designing Comfortable Digital Reading Surfaces',
        author: 'Editorial Typography Lab',
        creator: 'ZPDF Engine',
        pdfVersion: '1.6',
        pageSize: '595 × 842 pt (A4)',
        fileSize: '156 KB',
        subject: 'Digital reading ergonomics and display lighting',
      },
      samplePages: TYPO_PAGES,
      pageTexts: TYPO_PAGES.map((p) => p.searchText),
    },
  ];
}
