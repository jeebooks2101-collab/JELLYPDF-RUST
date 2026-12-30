#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod cache;
mod engine;
mod models;

use cache::{PageCache, PageCacheKey, ThumbCacheKey};
use engine::{init_pdfium, RealPdfDocument, RenderedPage};
use models::{
    AppPreferences, BlueLightPreset, ColorTheme, DocumentTab, EngineKind, MemoryProfile, ThemeMode,
};
use pdfium_render::prelude::Pdfium;
use slint::{Image, ModelRc, Rgba8Pixel, SharedPixelBuffer, VecModel};
use std::cell::RefCell;
use std::collections::HashMap;
use std::path::PathBuf;
use std::rc::Rc;

slint::include_modules!();

struct AppState {
    pdfium: Option<&'static Pdfium>,
    init_error: Option<String>,
    prefs: AppPreferences,
    cache: PageCache,
    tabs: Vec<DocumentTab>,
    docs: HashMap<u64, RealPdfDocument>,
    active_tab_index: usize,
    next_tab_id: u64,
    search_query: String,
    search_match_case: bool,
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
            active_tab_index: 0,
            next_tab_id: 1,
            search_query: String::new(),
            search_match_case: false,
        }
    }

    fn open_path(&mut self, path: PathBuf) -> Result<(), String> {
        let pdfium = self
            .pdfium
            .ok_or_else(|| self.init_error.clone().unwrap_or_else(|| "PDF engine unavailable".into()))?;

        // If already open, switch straight to that tab
        if let Some(pos) = self.tabs.iter().position(|t| t.path == path) {
            self.active_tab_index = pos;
            return Ok(());
        }

        let engine_kind = self.prefs.engine;
        let doc = RealPdfDocument::open(pdfium, &path, engine_kind).map_err(|e| e.to_string())?;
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
            page_count: doc.page_count,
            zoom: 1.0,
            rotation_deg: 0,
            bookmarks: Vec::new(),
            outline: doc.outline.clone(),
            properties: doc.properties.clone(),
        };

        self.docs.insert(id, doc);
        self.tabs.push(tab);
        self.active_tab_index = self.tabs.len() - 1;
        Ok(())
    }

    fn switch_engine(&mut self, kind: EngineKind) {
        if self.prefs.engine != kind {
            self.cache.clear_engine_pages(self.prefs.engine);
            self.prefs.engine = kind;
            for tab in &mut self.tabs {
                tab.properties.creator = format!("Jelly Reader ({} engine)", kind.label());
            }
        }
    }

    fn apply_memory_profile(&mut self, profile: MemoryProfile) {
        self.prefs.memory_profile = profile;
        self.cache.set_profile(profile);
    }

    fn render_cached_page(&mut self, tab_id: u64, page_1based: usize) -> Option<Image> {
        let tab = self.tabs.iter().find(|t| t.id == tab_id)?;
        let doc = self.docs.get(&tab_id)?;
        let page_index_0 = page_1based.saturating_sub(1);
        if page_index_0 >= tab.page_count {
            return None;
        }

        let base_width = 760.0 * tab.zoom.clamp(0.4, 3.0) * self.prefs.memory_profile.dpr_scale();
        let target_w = (base_width.round() as i32).clamp(320, 2800);
        let bucket = (target_w / 32) as u16;

        let key = PageCacheKey {
            tab_id,
            page_index: page_index_0,
            target_width_bucket: bucket,
            rotation_deg: tab.rotation_deg,
            invert_colors: self.prefs.invert_pdf_colors,
            engine: self.prefs.engine,
        };

        if let Some(cached) = self.cache.get_page(&key) {
            return Some(to_slint_image(&cached));
        }

        let rendered = doc
            .render_page(page_index_0, target_w, tab.rotation_deg, self.prefs.invert_pdf_colors)
            .ok()?;
        let arc = self.cache.insert_page(key, rendered);
        Some(to_slint_image(&arc))
    }

    fn render_cached_thumb(&mut self, tab_id: u64, page_1based: usize) -> Option<Image> {
        let tab = self.tabs.iter().find(|t| t.id == tab_id)?;
        let doc = self.docs.get(&tab_id)?;
        let page_index_0 = page_1based.saturating_sub(1);
        if page_index_0 >= tab.page_count {
            return None;
        }

        let key = ThumbCacheKey {
            tab_id,
            page_index: page_index_0,
            rotation_deg: tab.rotation_deg,
            invert_colors: self.prefs.invert_pdf_colors,
        };

        if let Some(cached) = self.cache.get_thumb(&key) {
            return Some(to_slint_image(&cached));
        }

        let rendered = doc
            .render_page(page_index_0, 170, tab.rotation_deg, self.prefs.invert_pdf_colors)
            .ok()?;
        let arc = self.cache.insert_thumb(key, rendered);
        Some(to_slint_image(&arc))
    }
}

fn to_slint_image(page: &RenderedPage) -> Image {
    let buffer =
        SharedPixelBuffer::<Rgba8Pixel>::clone_from_slice(&page.rgba, page.width, page.height);
    Image::from_rgba8(buffer)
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
    window.set_continuous_scroll(state.prefs.continuous_scroll);
    window.set_dual_page(state.prefs.dual_page);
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
        window.set_page_image(Image::default());
        window.set_page_image_second(Image::default());
        window.set_has_second_page(false);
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
    let dual_page = state.prefs.dual_page;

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

    // Render primary page bitmap
    if let Some(img) = state.render_cached_page(tab_id, current_page) {
        let sz = img.size();
        window.set_page_image_width(sz.width as i32);
        window.set_page_image_height(sz.height as i32);
        window.set_page_image(img);
    }

    // Render secondary page when Dual Page view is active
    if dual_page && current_page < page_count {
        if let Some(img2) = state.render_cached_page(tab_id, current_page + 1) {
            window.set_page_image_second(img2);
            window.set_has_second_page(true);
        } else {
            window.set_has_second_page(false);
        }
    } else {
        window.set_has_second_page(false);
    }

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

fn sync_search(window: &AppWindow, state: &AppState) {
    if state.tabs.is_empty() || state.search_query.trim().is_empty() {
        window.set_search_results(ModelRc::from(Rc::new(VecModel::<SearchRow>::default())));
        return;
    }
    let tab_id = state.tabs[state.active_tab_index].id;
    let Some(doc) = state.docs.get(&tab_id) else {
        window.set_search_results(ModelRc::from(Rc::new(VecModel::<SearchRow>::default())));
        return;
    };
    let hits = doc.search(&state.search_query, state.search_match_case, 60);
    let rows: Vec<SearchRow> = hits
        .into_iter()
        .map(|h| SearchRow {
            page: h.page as i32,
            snippet: h.snippet.into(),
        })
        .collect();
    window.set_search_results(ModelRc::from(Rc::new(VecModel::from(rows))));
}

fn main() -> Result<(), slint::PlatformError> {
    let window = AppWindow::new()?;
    let state = Rc::new(RefCell::new(AppState::new()));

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
                    .set_dark_mode(s.prefs.theme_mode == ThemeMode::Dark);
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
                w.global::<Theme>().set_dark_mode(dark);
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
                s.prefs.color_theme = match theme_idx {
                    1 => ColorTheme::Ember,
                    2 => ColorTheme::Indigo,
                    3 => ColorTheme::Emerald,
                    _ => ColorTheme::Classic,
                };
                w.global::<Theme>().set_color_theme_index(theme_idx);
            }
        });
    }

    // Rendering engine selection (ZPDF default / MuPDF / PDFium)
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_select_engine(move |engine_idx| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                s.switch_engine(EngineKind::from_index(engine_idx));
                sync_all(&w, &mut s);
            }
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
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_toggle_dual_page(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                s.prefs.dual_page = !s.prefs.dual_page;
                sync_all(&w, &mut s);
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

    // Sticky Zoom — stays locked strictly on the current page without scrolling to another page!
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_adjust_zoom(move |delta| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                let active_idx = s.active_tab_index;
                if let Some(tab) = s.tabs.get_mut(active_idx) {
                    tab.zoom = (tab.zoom + delta).clamp(0.4, 3.0);
                }
                sync_all(&w, &mut s);
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_set_zoom(move |zoom| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                let active_idx = s.active_tab_index;
                if let Some(tab) = s.tabs.get_mut(active_idx) {
                    tab.zoom = zoom.clamp(0.4, 3.0);
                }
                sync_all(&w, &mut s);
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

    // Real text search
    {
        let ui = window.as_weak();
        let st = Rc::clone(&state);
        window.on_run_search(move |query| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.borrow_mut();
                s.search_query = query.to_string();
                sync_search(&w, &s);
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
                sync_search(&w, &s);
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
                    sync_all(&w, &mut s);
                    sync_search(&w, &s);
                    drop(s);
                    w.invoke_reset_canvas_scroll_top();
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
                    sync_all(&w, &mut s);
                    sync_search(&w, &s);
                }
            }
        });
    }

    window.run()
}
