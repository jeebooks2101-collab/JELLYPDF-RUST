#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod cache;
mod engine;
mod models;

use cache::{PageCache, PageCacheKey, ThumbCacheKey};
use engine::{
    apply_highlights_and_transform, init_pdfium, is_engine_compiled, open_document, PdfBackend,
    RenderedPage,
};
use models::{
    AppPreferences, BlueLightPreset, ColorTheme, DocumentTab, EngineKind, HighlightRect,
    MemoryProfile, SearchHit, ThemeMode,
};
use pdfium_render::prelude::Pdfium;
use slint::{Image, ModelRc, Rgba8Pixel, SharedPixelBuffer, Timer, TimerMode, VecModel};
use std::cell::RefCell;
use std::collections::HashMap;
use std::path::PathBuf;
use std::rc::Rc;
use std::time::Duration;

slint::include_modules!();

struct AppState {
    pdfium: Option<&'static Pdfium>,
    init_error: Option<String>,
    prefs: AppPreferences,
    cache: PageCache,
    tabs: Vec<DocumentTab>,
    docs: HashMap<u64, Box<dyn PdfBackend>>,
    highlight_cache: HashMap<(u64, usize), Vec<Vec<HighlightRect>>>,
    active_tab_index: usize,
    next_tab_id: u64,
    search_query: String,
    search_match_case: bool,
    search_hits: Vec<SearchHit>,
    search_active_index: usize,
}

impl AppState {
    fn new() -> Self {
        let prefs = AppPreferences::default();
        let cache = PageCache::new(prefs.memory_profile);
        let (pdfium, init_error) = match init_pdfium() {
            Ok(p) => (Some(p), None),
            Err(e) => (None, Some(e.to_string())),
        };
        Self {
            pdfium,
            init_error,
            prefs,
            cache,
            tabs: Vec::new(), // No pre-installed default PDFs — starts on clean Home Screen
            docs: HashMap::new(),
            highlight_cache: HashMap::new(),
            active_tab_index: 0,
            next_tab_id: 1,
            search_query: String::new(),
            search_match_case: false,
            search_hits: Vec::new(),
            search_active_index: 0,
        }
    }

    fn open_path(&mut self, path: PathBuf) -> Result<(), String> {
        // If already open, switch straight to that tab
        if let Some(pos) = self.tabs.iter().position(|t| t.path == path) {
            self.active_tab_index = pos;
            return Ok(());
        }

        let engine_kind = self.prefs.engine;
        let doc = open_document(self.pdfium, &path, engine_kind).map_err(|e| e.to_string())?;
        let filename = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("Document.pdf")
            .to_string();

        let id = self.next_tab_id;
        self.next_tab_id += 1;

        let tab = DocumentTab {
            id,
            filename,
            path,
            current_page: 1,
            page_count: doc.page_count(),
            zoom: 1.0,
            rotation_deg: 0,
            bookmarks: Vec::new(),
            outline: doc.outline().to_vec(),
            properties: doc.properties().clone(),
        };

        self.docs.insert(id, doc);
        self.tabs.push(tab);
        self.active_tab_index = self.tabs.len() - 1;
        Ok(())
    }

    fn switch_engine(&mut self, kind: EngineKind) -> Result<(), String> {
        let prev_engine = self.prefs.engine;
        self.cache.clear_engine_pages(prev_engine);
        self.highlight_cache.clear();
        self.prefs.engine = kind;

        let mut first_error: Option<String> = None;
        for tab in &mut self.tabs {
            match open_document(self.pdfium, &tab.path, kind) {
                Ok(doc) => {
                    tab.page_count = doc.page_count();
                    tab.current_page = tab.current_page.clamp(1, tab.page_count.max(1));
                    tab.outline = doc.outline().to_vec();
                    tab.properties = doc.properties().clone();
                    self.docs.insert(tab.id, doc);
                }
                Err(err) => {
                    if first_error.is_none() {
                        first_error = Some(err.to_string());
                    }
                }
            }
        }

        if let Some(err) = first_error {
            Err(err)
        } else {
            Ok(())
        }
    }

    fn apply_memory_profile(&mut self, profile: MemoryProfile) {
        self.prefs.memory_profile = profile;
        self.cache.set_profile(profile);
    }

    fn get_page_highlight_rects(
        &mut self,
        tab_id: u64,
        page_index_0: usize,
    ) -> Vec<Vec<HighlightRect>> {
        if self.search_query.trim().is_empty() {
            return Vec::new();
        }
        let cache_key = (tab_id, page_index_0);
        if let Some(cached) = self.highlight_cache.get(&cache_key) {
            return cached.clone();
        }
        let rects = match self.docs.get(&tab_id) {
            Some(doc) => {
                doc.page_match_rects(page_index_0, &self.search_query, self.search_match_case)
            }
            None => Vec::new(),
        };
        self.highlight_cache.insert(cache_key, rects.clone());
        rects
    }

    fn render_cached_page(
        &mut self,
        tab_id: u64,
        page_1based: usize,
        pages_per_view: usize,
    ) -> Option<Image> {
        let (page_count, zoom, rotation_deg) = {
            let tab = self.tabs.iter().find(|t| t.id == tab_id)?;
            (tab.page_count, tab.zoom, tab.rotation_deg)
        };
        let page_index_0 = page_1based.saturating_sub(1);
        if page_index_0 >= page_count {
            return None;
        }

        let ppv_base = match pages_per_view {
            2 => 520.0,
            3 => 380.0,
            4 => 300.0,
            _ => 760.0,
        };
        let base_width = ppv_base * zoom.clamp(0.4, 3.0) * self.prefs.memory_profile.dpr_scale();
        let target_w = (base_width.round() as i32).clamp(220, 2600);
        let bucket = (target_w / 32) as u16;

        let key = PageCacheKey {
            tab_id,
            page_index: page_index_0,
            target_width_bucket: bucket,
            engine: self.prefs.engine,
        };

        let raw = if let Some(cached) = self.cache.get_page(&key) {
            cached
        } else {
            let rendered = self
                .docs
                .get(&tab_id)?
                .render_raw_page(page_index_0, target_w)
                .ok()?;
            self.cache.insert_page(key, rendered)
        };

        let rects = self.get_page_highlight_rects(tab_id, page_index_0);
        let active_occ = if self.search_hits.is_empty() {
            None
        } else {
            let idx = self.search_active_index.min(self.search_hits.len() - 1);
            let h = &self.search_hits[idx];
            if h.page == page_1based {
                Some(h.occurrence_on_page)
            } else {
                None
            }
        };

        let final_page = apply_highlights_and_transform(
            &raw,
            &rects,
            active_occ,
            rotation_deg,
            self.prefs.invert_pdf_colors,
        );
        Some(to_slint_image(&final_page))
    }

    fn render_cached_thumb(&mut self, tab_id: u64, page_1based: usize) -> Option<Image> {
        let (page_count, rotation_deg) = {
            let tab = self.tabs.iter().find(|t| t.id == tab_id)?;
            (tab.page_count, tab.rotation_deg)
        };
        let page_index_0 = page_1based.saturating_sub(1);
        if page_index_0 >= page_count {
            return None;
        }

        let key = ThumbCacheKey {
            tab_id,
            page_index: page_index_0,
            rotation_deg,
            invert_colors: self.prefs.invert_pdf_colors,
            engine: self.prefs.engine,
        };

        if let Some(cached) = self.cache.get_thumb(&key) {
            return Some(to_slint_image(&cached));
        }

        let raw = self
            .docs
            .get(&tab_id)?
            .render_raw_page(page_index_0, 170)
            .ok()?;
        let transformed = apply_highlights_and_transform(
            &raw,
            &[],
            None,
            rotation_deg,
            self.prefs.invert_pdf_colors,
        );
        let arc = self.cache.insert_thumb(key, transformed);
        Some(to_slint_image(&arc))
    }
}

fn to_slint_image(page: &RenderedPage) -> Image {
    let buffer =
        SharedPixelBuffer::<Rgba8Pixel>::clone_from_slice(&page.rgba, page.width, page.height);
    Image::from_rgba8(buffer)
}

fn build_and_push_page_rows(window: &AppWindow, state: &mut AppState) {
    if state.tabs.is_empty() {
        window.set_page_rows(ModelRc::from(Rc::new(VecModel::<PageRow>::default())));
        window.set_active_row_index(0);
        window.set_window_start_page(1);
        window.set_window_end_page(1);
        return;
    }

    let pages_per_view = state.prefs.pages_per_view.clamp(1, 4);
    let continuous = state.prefs.continuous_scroll;
    let active_idx = state.active_tab_index;
    let tab_id = state.tabs[active_idx].id;
    let current_page = state.tabs[active_idx].current_page;
    let page_count = state.tabs[active_idx].page_count;

    // Build aligned consecutive multi-page rows (1→[1],[2]; 2→[1,2],[3,4]; 3→[1,2,3],[4,5,6]; 4→[1,2,3,4],...)
    let active_group_start = ((current_page.saturating_sub(1)) / pages_per_view) * pages_per_view + 1;

    let (win_start, rows_to_render): (usize, usize) = if continuous {
        let (rows_before, total_rows) = match pages_per_view {
            2 => (1usize, 6usize), // up to 12 pages
            3 => (1usize, 4usize), // up to 12 pages
            4 => (1usize, 3usize), // up to 12 pages
            _ => (2usize, 10usize), // up to 10 consecutive pages
        };
        let back_pages = rows_before * pages_per_view;
        let ws = active_group_start.saturating_sub(back_pages).max(1);
        (ws, total_rows)
    } else {
        (active_group_start, 1)
    };

    let mut page_rows: Vec<PageRow> = Vec::with_capacity(rows_to_render);
    let mut active_row_index: i32 = 0;
    let mut last_page_in_window = win_start;
    let mut ref_w = 680i32;
    let mut ref_h = 880i32;

    let mut group_start = win_start;
    for row_idx in 0..rows_to_render {
        if group_start > page_count {
            break;
        }
        let row_end = (group_start + pages_per_view - 1).min(page_count);
        if current_page >= group_start && current_page <= row_end {
            active_row_index = row_idx as i32;
        }

        let mut row = PageRow {
            count: (row_end - group_start + 1) as i32,
            p1_num: 0,
            p1_img: Image::default(),
            p1_w: 680,
            p1_h: 880,
            p2_num: 0,
            p2_img: Image::default(),
            p2_w: 680,
            p2_h: 880,
            p3_num: 0,
            p3_img: Image::default(),
            p3_w: 680,
            p3_h: 880,
            p4_num: 0,
            p4_img: Image::default(),
            p4_w: 680,
            p4_h: 880,
        };

        for slot in 0..(row.count as usize) {
            let p_num = group_start + slot;
            last_page_in_window = p_num;
            if let Some(img) = state.render_cached_page(tab_id, p_num, pages_per_view) {
                let sz = img.size();
                let w_i = (sz.width as i32).max(1);
                let h_i = (sz.height as i32).max(1);
                if p_num == current_page || (row_idx == 0 && slot == 0) {
                    ref_w = w_i;
                    ref_h = h_i;
                }
                match slot {
                    0 => {
                        row.p1_num = p_num as i32;
                        row.p1_w = w_i;
                        row.p1_h = h_i;
                        row.p1_img = img;
                    }
                    1 => {
                        row.p2_num = p_num as i32;
                        row.p2_w = w_i;
                        row.p2_h = h_i;
                        row.p2_img = img;
                    }
                    2 => {
                        row.p3_num = p_num as i32;
                        row.p3_w = w_i;
                        row.p3_h = h_i;
                        row.p3_img = img;
                    }
                    _ => {
                        row.p4_num = p_num as i32;
                        row.p4_w = w_i;
                        row.p4_h = h_i;
                        row.p4_img = img;
                    }
                }
            }
        }

        page_rows.push(row);
        group_start += pages_per_view;
    }

    window.set_page_image_width(ref_w);
    window.set_page_image_height(ref_h);
    window.set_page_rows(ModelRc::from(Rc::new(VecModel::from(page_rows))));
    window.set_active_row_index(active_row_index);
    window.set_window_start_page(win_start as i32);
    window.set_window_end_page(last_page_in_window as i32);
}

fn rerender_active_pages_only(window: &AppWindow, state: &mut AppState) {
    if state.tabs.is_empty() {
        return;
    }
    let active_idx = state.active_tab_index;
    let zoom = state.tabs[active_idx].zoom;
    window.set_zoom_percent((zoom * 100.0).round() as i32);
    build_and_push_page_rows(window, state);
}

fn schedule_zoom_rerender(
    timer: &Rc<Timer>,
    ui: &slint::Weak<AppWindow>,
    st: &Rc<RefCell<AppState>>,
) {
    let ui_cb = ui.clone();
    let st_cb = Rc::clone(st);
    timer.start(TimerMode::SingleShot, Duration::from_millis(160), move || {
        if let Some(w) = ui_cb.upgrade() {
            let mut s = st_cb.borrow_mut();
            rerender_active_pages_only(&w, &mut s);
        }
    });
}

fn sync_all(window: &AppWindow, state: &mut AppState) {
    let has_doc = !state.tabs.is_empty();
    window.set_has_document(has_doc);
    window.set_engine_index(state.prefs.engine.to_index());
    window.set_memory_profile_index(match state.prefs.memory_profile {
        MemoryProfile::UltraLow => 0,
        MemoryProfile::Balanced => 1,
        MemoryProfile::Sharp => 2,
    });
    let pages_per_view = state.prefs.pages_per_view.clamp(1, 4);
    let continuous = state.prefs.continuous_scroll;
    window.set_continuous_scroll(continuous);
    window.set_pages_per_view(pages_per_view as i32);
    window.set_invert_pdf(state.prefs.invert_pdf_colors);
    window.set_blue_light_enabled(state.prefs.blue_light_enabled);
    window.set_blue_light_preset_index(state.prefs.blue_light_preset.to_index());
    window.set_blue_light_warmth(state.prefs.blue_light_warmth);
    window.set_blue_light_brightness(state.prefs.blue_light_brightness);
    window.set_tint_entire_window(state.prefs.tint_entire_window);

    let tab_items: Vec<TabItem> = state
        .tabs
        .iter()
        .enumerate()
        .map(|(idx, t)| TabItem {
            id: t.id as i32,
            filename: t.filename.as_str().into(),
            current_page: t.current_page as i32,
            page_count: t.page_count as i32,
            active: idx == state.active_tab_index,
        })
        .collect();
    window.set_tabs(ModelRc::from(Rc::new(VecModel::from(tab_items))));
    window.set_tab_count(state.tabs.len() as i32);

    if !has_doc {
        window.set_active_filename("".into());
        window.set_current_page(1);
        window.set_page_count(0);
        window.set_page_rows(ModelRc::from(Rc::new(VecModel::<PageRow>::default())));
        window.set_active_row_index(0);
        window.set_window_start_page(1);
        window.set_window_end_page(1);
        window.set_thumbnails(ModelRc::from(Rc::new(VecModel::<ThumbItem>::default())));
        window.set_outline_items(ModelRc::from(Rc::new(VecModel::<OutlineRow>::default())));
        window.set_bookmark_items(ModelRc::from(Rc::new(VecModel::<BookmarkRow>::default())));
        if let Some(err) = &state.init_error {
            window.set_status_error(err.as_str().into());
        }
        return;
    }

    let tab_id = state.tabs[state.active_tab_index].id;
    let filename = state.tabs[state.active_tab_index].filename.clone();
    let current_page = state.tabs[state.active_tab_index].current_page;
    let page_count = state.tabs[state.active_tab_index].page_count;
    let zoom = state.tabs[state.active_tab_index].zoom;
    let rotation_deg = state.tabs[state.active_tab_index].rotation_deg;
    let bookmarks = state.tabs[state.active_tab_index].bookmarks.clone();
    let outline = state.tabs[state.active_tab_index].outline.clone();
    let props = state.tabs[state.active_tab_index].properties.clone();

    window.set_active_filename(filename.into());
    window.set_current_page(current_page as i32);
    window.set_page_count(page_count as i32);
    window.set_zoom_percent((zoom * 100.0).round() as i32);
    window.set_rotation_deg(rotation_deg);
    window.set_current_bookmarked(bookmarks.contains(&current_page));

    // Properties modal data
    window.set_prop_title(props.title.into());
    window.set_prop_author(props.author.into());
    window.set_prop_creator(props.creator.into());
    window.set_prop_version(props.pdf_version.into());
    window.set_prop_page_size(props.page_size.into());
    window.set_prop_file_size(props.file_size_label.into());

    // Render active page rows
    build_and_push_page_rows(window, state);

    // Windowed lazy thumbnails around current page (super fast even on 1000-page textbooks!)
    let half_window = 10usize;
    let start_page = current_page.saturating_sub(half_window).max(1);
    let end_page = (start_page + half_window * 2).min(page_count);
    let mut thumbs = Vec::with_capacity(end_page.saturating_sub(start_page) + 1);
    for p in start_page..=end_page {
        let img = state.render_cached_thumb(tab_id, p).unwrap_or_default();
        thumbs.push(ThumbItem {
            page_number: p as i32,
            active: p == current_page,
            bookmarked: bookmarks.contains(&p),
            image: img,
        });
    }
    window.set_thumbnails(ModelRc::from(Rc::new(VecModel::from(thumbs))));

    // Outline items
    let outline_rows: Vec<OutlineRow> = outline
        .into_iter()
        .map(|o| OutlineRow {
            title: o.title.into(),
            page: o.page as i32,
        })
        .collect();
    window.set_outline_items(ModelRc::from(Rc::new(VecModel::from(outline_rows))));

    // Bookmarks items
    let mut sorted_bm = bookmarks;
    sorted_bm.sort_unstable();
    let bm_rows: Vec<BookmarkRow> = sorted_bm
        .into_iter()
        .map(|p| BookmarkRow { page: p as i32 })
        .collect();
    window.set_bookmark_items(ModelRc::from(Rc::new(VecModel::from(bm_rows))));
}

fn refresh_search_hits(state: &mut AppState) {
    state.highlight_cache.clear();
    if state.tabs.is_empty() || state.search_query.trim().is_empty() {
        state.search_hits.clear();
        state.search_active_index = 0;
        return;
    }
    let tab_id = state.tabs[state.active_tab_index].id;
    if let Some(doc) = state.docs.get(&tab_id) {
        state.search_hits = doc.search(&state.search_query, state.search_match_case, 2000);
        state.search_active_index = 0;
    } else {
        state.search_hits.clear();
        state.search_active_index = 0;
    }
}

fn push_search_ui(window: &AppWindow, state: &AppState) {
    let total = state.search_hits.len();
    let active = if total == 0 {
        0
    } else {
        state.search_active_index.min(total - 1)
    };
    window.set_search_match_count(total as i32);
    window.set_search_match_index(if total == 0 { -1 } else { active as i32 });

    let rows: Vec<SearchRow> = state
        .search_hits
        .iter()
        .enumerate()
        .map(|(i, h)| SearchRow {
            index: i as i32,
            page: h.page as i32,
            snippet: h.snippet.as_str().into(),
            active: total > 0 && i == active,
        })
        .collect();
    window.set_search_results(ModelRc::from(Rc::new(VecModel::from(rows))));
}

fn sync_search(window: &AppWindow, state: &mut AppState) {
    refresh_search_hits(state);
    push_search_ui(window, state);
}

fn jump_to_search_index(window: &AppWindow, state: &mut AppState, target_idx: usize) {
    if state.search_hits.is_empty() {
        return;
    }
    let clamped = target_idx % state.search_hits.len();
    state.search_active_index = clamped;
    let target_page = state.search_hits[clamped].page;
    let active_tab_idx = state.active_tab_index;
    if let Some(tab) = state.tabs.get_mut(active_tab_idx) {
        tab.current_page = target_page.clamp(1, tab.page_count.max(1));
    }
    push_search_ui(window, state);
    sync_all(window, state);
}

fn main() -> Result<(), slint::PlatformError> {
    let window = AppWindow::new()?;
    let state = Rc::new(RefCell::new(AppState::new()));
    // Debounce timer keeps Ctrl++ / Ctrl+- / Ctrl+Scroll instant (GPU scale immediately, crisp re-render 160ms later)
    let zoom_timer = Rc::new(Timer::default());
    // Loading overlay animation timer when switching between ZPDF / MuPDF / PDFium
    let engine_timer = Rc::new(Timer::default());

    // Immediately open any PDF file passed from Windows 11 Explorer ("Open with" / Default PDF Reader)
    {
        let mut s = state.borrow_mut();
        for arg in std::env::args().skip(1) {
            let path = PathBuf::from(&arg);
            if path.exists()
                && path
                    .extension()
                    .and_then(|e| e.to_str())
                    .map(|e| e.eq_ignore_ascii_case("pdf"))
                    .unwrap_or(false)
            {
                if let Err(err) = s.open_path(path) {
                    window.set_status_error(err.into());
                }
            }
        }
        sync_all(&window, &mut s);
        drop(s);
        window.invoke_focus_reader();
    }

    // Open PDF file dialog (supports multi-select)
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_open_pdf(move || {
            if let Some(paths) = rfd::FileDialog::new()
                .add_filter("PDF Documents", &["pdf"])
                .pick_files()
            {
                if let Some(w) = ui.upgrade() {
                    let mut s = st.borrow_mut();
                    w.set_status_error("".into());
                    for path in paths {
                        if let Err(err) = s.open_path(path) {
                            w.set_status_error(err.into());
                        }
                    }
                    sync_all(&w, &mut s);
                    drop(s);
                    w.invoke_reset_canvas_scroll_top();
                    w.invoke_focus_reader();
                }
            }
        });
    }

    // Toggle Light / Dark chrome (Ctrl+D)
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_toggle_dark_mode(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                s.prefs.theme_mode = match s.prefs.theme_mode {
                    ThemeMode::Light => ThemeMode::Dark,
                    ThemeMode::Dark => ThemeMode::Light,
                };
                w.global::<Theme>()
                    .set_dark(s.prefs.theme_mode == ThemeMode::Dark);
            }
        });
    }

    // Explicit Dark/Light selection from Settings
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_set_dark_mode(move |dark| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                s.prefs.theme_mode = if dark { ThemeMode::Dark } else { ThemeMode::Light };
                w.global::<Theme>().set_dark(dark);
            }
        });
    }

    // Color Theme selection (0=Classic, 1=Ember, 2=Indigo, 3=Emerald)
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_select_color_theme(move |theme_idx| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                let theme_id = match theme_idx {
                    1 => {
                        s.prefs.color_theme = ColorTheme::Ember;
                        ThemeId::Ember
                    }
                    2 => {
                        s.prefs.color_theme = ColorTheme::Indigo;
                        ThemeId::Indigo
                    }
                    3 => {
                        s.prefs.color_theme = ColorTheme::Emerald;
                        ThemeId::Emerald
                    }
                    _ => {
                        s.prefs.color_theme = ColorTheme::Classic;
                        ThemeId::Classic
                    }
                };
                w.global::<Theme>().set_active(theme_id);
            }
        });
    }

    // Rendering engine selection (ZPDF / MuPDF / PDFium) with Jelly logo loading bar overlay
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        let et = Rc::clone(&engine_timer);
        window.on_select_engine(move |engine_idx| {
            let Some(w) = ui.upgrade() else {
                return;
            };
            let kind = EngineKind::from_index(engine_idx);
            let native_ready = is_engine_compiled(kind);
            let init_status = if native_ready {
                format!("Initializing native {} backend...", kind.label())
            } else {
                format!(
                    "Loading {} profile (using PDFium fallback — feature not compiled)",
                    kind.label()
                )
            };

            w.set_engine_loading(true);
            w.set_engine_loading_name(kind.label().into());
            w.set_engine_loading_progress(0.12);
            w.set_engine_loading_status(init_status.into());

            let step = Rc::new(RefCell::new(0u32));
            let ui_cb = ui.clone();
            let st_cb = Rc::clone(&st);
            let et_weak = Rc::downgrade(&et);

            et.start(TimerMode::Repeated, Duration::from_millis(45), move || {
                let Some(w_tick) = ui_cb.upgrade() else {
                    if let Some(t) = et_weak.upgrade() {
                        t.stop();
                    }
                    return;
                };

                let next_step = {
                    let mut c = step.borrow_mut();
                    *c += 1;
                    *c
                };

                match next_step {
                    1 => {
                        w_tick.set_engine_loading_progress(0.32);
                        w_tick.set_engine_loading_status("Clearing previous page cache...".into());
                    }
                    2 => {
                        w_tick.set_engine_loading_progress(0.55);
                        w_tick.set_engine_loading_status(
                            format!("Opening document with {}...", kind.label()).into(),
                        );
                    }
                    3 => {
                        let mut s = st_cb.borrow_mut();
                        if let Err(err) = s.switch_engine(kind) {
                            w_tick.set_status_error(err.into());
                        } else {
                            w_tick.set_status_error("".into());
                        }
                        refresh_search_hits(&mut s);
                        sync_all(&w_tick, &mut s);
                        push_search_ui(&w_tick, &s);
                        w_tick.set_engine_loading_progress(0.84);
                        w_tick.set_engine_loading_status("Re-rendering active pages...".into());
                    }
                    4 => {
                        w_tick.set_engine_loading_progress(1.0);
                        w_tick.set_engine_loading_status("Ready!".into());
                    }
                    _ => {
                        if let Some(t) = et_weak.upgrade() {
                            t.stop();
                        }
                        w_tick.set_engine_loading(false);
                        w_tick.invoke_focus_reader();
                    }
                }
            });
        });
    }

    // Memory & Performance profile selection
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_select_memory_profile(move |profile_idx| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                let profile = match profile_idx {
                    0 => MemoryProfile::UltraLow,
                    2 => MemoryProfile::Sharp,
                    _ => MemoryProfile::Balanced,
                };
                s.apply_memory_profile(profile);
                sync_all(&w, &mut s);
            }
        });
    }

    // Blue Light Filter controls
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_select_blue_light_preset(move |preset_idx| {
            if let Some(w) = ui.upgrade() {
                let preset = BlueLightPreset::from_index(preset_idx);
                let (warmth, brightness) = preset.warmth_and_brightness();
                let mut s = st.borrow_mut();
                s.prefs.blue_light_preset = preset;
                s.prefs.blue_light_enabled = preset != BlueLightPreset::Off;
                s.prefs.blue_light_warmth = warmth;
                s.prefs.blue_light_brightness = brightness;
                w.set_blue_light_preset_index(preset_idx);
                w.set_blue_light_enabled(s.prefs.blue_light_enabled);
                w.set_blue_light_warmth(warmth);
                w.set_blue_light_brightness(brightness);
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_toggle_blue_light(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                s.prefs.blue_light_enabled = !s.prefs.blue_light_enabled;
                if s.prefs.blue_light_enabled && s.prefs.blue_light_preset == BlueLightPreset::Off {
                    let (warmth, brightness) = BlueLightPreset::Soft.warmth_and_brightness();
                    s.prefs.blue_light_preset = BlueLightPreset::Soft;
                    s.prefs.blue_light_warmth = warmth;
                    s.prefs.blue_light_brightness = brightness;
                    w.set_blue_light_preset_index(1);
                    w.set_blue_light_warmth(warmth);
                    w.set_blue_light_brightness(brightness);
                }
                w.set_blue_light_enabled(s.prefs.blue_light_enabled);
            }
        });
    }
    {
        let st = Rc::clone(&state);
        window.on_set_blue_light_warmth(move |v| {
            let mut s = st.borrow_mut();
            s.prefs.blue_light_warmth = v.clamp(0.0, 1.0);
        });
    }
    {
        let st = Rc::clone(&state);
        window.on_set_blue_light_brightness(move |v| {
            let mut s = st.borrow_mut();
            s.prefs.blue_light_brightness = v.clamp(0.5, 1.0);
        });
    }
    {
        let st = Rc::clone(&state);
        window.on_set_tint_entire_window(move |v| {
            let mut s = st.borrow_mut();
            s.prefs.tint_entire_window = v;
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_reset_blue_light(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                let (warmth, brightness) = BlueLightPreset::Soft.warmth_and_brightness();
                s.prefs.blue_light_preset = BlueLightPreset::Soft;
                s.prefs.blue_light_enabled = true;
                s.prefs.blue_light_warmth = warmth;
                s.prefs.blue_light_brightness = brightness;
                s.prefs.tint_entire_window = true;
                w.set_blue_light_preset_index(1);
                w.set_blue_light_enabled(true);
                w.set_blue_light_warmth(warmth);
                w.set_blue_light_brightness(brightness);
                w.set_tint_entire_window(true);
            }
        });
    }

    // Reading preferences toggles
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_toggle_continuous_scroll(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                s.prefs.continuous_scroll = !s.prefs.continuous_scroll;
                sync_all(&w, &mut s);
                drop(s);
                w.invoke_reset_canvas_scroll_top();
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_set_pages_per_view(move |ppv| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                s.prefs.pages_per_view = (ppv.clamp(1, 4)) as usize;
                sync_all(&w, &mut s);
                drop(s);
                w.invoke_reset_canvas_scroll_top();
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_toggle_invert_pdf(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                s.prefs.invert_pdf_colors = !s.prefs.invert_pdf_colors;
                sync_all(&w, &mut s);
            }
        });
    }

    // Instant page jump — ZERO animation!
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_go_to_page(move |page| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                let active_idx = s.active_tab_index;
                if let Some(tab) = s.tabs.get_mut(active_idx) {
                    let target = (page.max(1) as usize).min(tab.page_count.max(1));
                    tab.current_page = target;
                }
                sync_all(&w, &mut s);
                drop(s);
                w.invoke_reset_canvas_scroll_top();
            }
        });
    }

    // Instant GPU Zoom (<16ms): scales existing page textures immediately + debounces crisp PDFium re-render!
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        let zt = Rc::clone(&zoom_timer);
        window.on_adjust_zoom(move |delta| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                let active_idx = s.active_tab_index;
                if let Some(tab) = s.tabs.get_mut(active_idx) {
                    tab.zoom = (tab.zoom + delta).clamp(0.4, 3.0);
                    w.set_zoom_percent((tab.zoom * 100.0).round() as i32);
                }
                drop(s);
                schedule_zoom_rerender(&zt, &ui, &st);
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        let zt = Rc::clone(&zoom_timer);
        window.on_set_zoom(move |zoom| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                let active_idx = s.active_tab_index;
                if let Some(tab) = s.tabs.get_mut(active_idx) {
                    tab.zoom = zoom.clamp(0.4, 3.0);
                    w.set_zoom_percent((tab.zoom * 100.0).round() as i32);
                }
                drop(s);
                schedule_zoom_rerender(&zt, &ui, &st);
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_rotate_cw(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                let active_idx = s.active_tab_index;
                if let Some(tab) = s.tabs.get_mut(active_idx) {
                    tab.rotation_deg = (tab.rotation_deg + 90) % 360;
                }
                sync_all(&w, &mut s);
            }
        });
    }

    // Toggle bookmark on current page
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_toggle_bookmark(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                let active_idx = s.active_tab_index;
                if let Some(tab) = s.tabs.get_mut(active_idx) {
                    let p = tab.current_page;
                    if let Some(idx) = tab.bookmarks.iter().position(|&b| b == p) {
                        tab.bookmarks.remove(idx);
                    } else {
                        tab.bookmarks.push(p);
                    }
                }
                sync_all(&w, &mut s);
            }
        });
    }

    // Real text search (all occurrences across PDF + instant on-page yellow/orange highlights)
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_run_search(move |query| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                s.search_query = query.to_string();
                sync_search(&w, &mut s);
                build_and_push_page_rows(&w, &mut s);
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_toggle_match_case(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                s.search_match_case = !s.search_match_case;
                w.set_search_match_case(s.search_match_case);
                sync_search(&w, &mut s);
                build_and_push_page_rows(&w, &mut s);
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_search_next(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                if !s.search_hits.is_empty() {
                    let next = (s.search_active_index + 1) % s.search_hits.len();
                    jump_to_search_index(&w, &mut s, next);
                    drop(s);
                    w.invoke_reset_canvas_scroll_top();
                }
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_search_prev(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                let len = s.search_hits.len();
                if len > 0 {
                    let prev = if s.search_active_index == 0 {
                        len - 1
                    } else {
                        s.search_active_index - 1
                    };
                    jump_to_search_index(&w, &mut s, prev);
                    drop(s);
                    w.invoke_reset_canvas_scroll_top();
                }
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_select_search_hit(move |idx| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                if idx >= 0 && (idx as usize) < s.search_hits.len() {
                    jump_to_search_index(&w, &mut s, idx as usize);
                    drop(s);
                    w.invoke_reset_canvas_scroll_top();
                }
            }
        });
    }

    // Multi-tab switcher
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_select_tab(move |tab_id| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                if let Some(pos) = s.tabs.iter().position(|t| t.id == tab_id as u64) {
                    s.active_tab_index = pos;
                    let keep_id = s.tabs[pos].id;
                    if s.prefs.unload_inactive_tabs {
                        s.cache.evict_inactive_tabs(keep_id);
                    }
                    refresh_search_hits(&mut s);
                    sync_all(&w, &mut s);
                    push_search_ui(&w, &s);
                    drop(s);
                    w.invoke_reset_canvas_scroll_top();
                    w.invoke_focus_reader();
                }
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_close_tab(move |tab_id| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                if let Some(pos) = s.tabs.iter().position(|t| t.id == tab_id as u64) {
                    let removed = s.tabs.remove(pos);
                    s.docs.remove(&removed.id);
                    s.highlight_cache.clear();
                    if s.tabs.is_empty() {
                        s.active_tab_index = 0;
                        s.cache.evict_inactive_tabs(0);
                    } else {
                        if s.active_tab_index >= s.tabs.len() {
                            s.active_tab_index = s.tabs.len() - 1;
                        }
                        let keep_id = s.tabs[s.active_tab_index].id;
                        s.cache.evict_inactive_tabs(keep_id);
                    }
                    refresh_search_hits(&mut s);
                    sync_all(&w, &mut s);
                    push_search_ui(&w, &s);
                }
            }
        });
    }

    window.run()
}
