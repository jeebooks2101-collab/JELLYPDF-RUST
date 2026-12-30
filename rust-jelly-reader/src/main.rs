#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod cache;
mod engine;
mod models;

use cache::PageCache;
use engine::{create_engine, PdfEngine};
use models::{
    AppPreferences, BlueLightPreset, ColorTheme, DocumentProperties, DocumentTab, EngineKind,
    MemoryProfile, ThemeMode,
};
use parking_lot::Mutex;
use slint::{ModelRc, VecModel};
use std::rc::Rc;
use std::sync::Arc;

slint::include_modules!();

struct AppState {
    prefs: AppPreferences,
    engine: Box<dyn PdfEngine>,
    cache: PageCache,
    tabs: Vec<DocumentTab>,
    active_tab_index: usize,
    next_tab_id: u64,
}

impl AppState {
    fn new() -> Self {
        let prefs = AppPreferences::default();
        let engine = create_engine(prefs.engine);
        let cache = PageCache::new(prefs.memory_profile);
        let tabs = vec![
            DocumentTab {
                id: 1,
                filename: "Optimal_Design_and_Finite_Element_Simulation_of_Induction_Cooker_Magnetic_Circuit.pdf".into(),
                path: None,
                current_page: 1,
                page_count: 4,
                zoom: 1.0,
                rotation_deg: 0,
                bookmarks: vec![1, 3],
                outline: vec![],
                attachments: vec![],
                properties: DocumentProperties {
                    title: "Optimal Design and Finite Element Simulation of Induction Cooker Magnetic Circuit".into(),
                    author: "Qiang Tong, Lianmin Hu".into(),
                    creator: "Jelly Reader (ZPDF Engine)".into(),
                    pdf_version: "1.7".into(),
                    page_size: "Letter (8.5 × 11 in)".into(),
                    file_size_label: "1.2 MB".into(),
                    page_count: 4,
                },
            },
            DocumentTab {
                id: 2,
                filename: "CONTROL-SYSTEM-NORMAN S. NISE.pdf".into(),
                path: None,
                current_page: 26,
                page_count: 943,
                zoom: 1.48,
                rotation_deg: 0,
                bookmarks: vec![26, 114],
                outline: vec![],
                attachments: vec![],
                properties: DocumentProperties {
                    title: "Control Systems Engineering".into(),
                    author: "Norman S. Nise".into(),
                    creator: "Jelly Reader (ZPDF Engine)".into(),
                    pdf_version: "1.7".into(),
                    page_size: "Letter (8.5 × 11 in)".into(),
                    file_size_label: "18.4 MB".into(),
                    page_count: 943,
                },
            },
        ];

        Self {
            prefs,
            engine,
            cache,
            tabs,
            active_tab_index: 0,
            next_tab_id: 3,
        }
    }

    fn switch_engine(&mut self, kind: EngineKind) {
        if self.prefs.engine != kind {
            self.cache.clear_engine_pages(self.prefs.engine);
            self.prefs.engine = kind;
            self.engine = create_engine(kind);
        }
    }

    fn apply_memory_profile(&mut self, profile: MemoryProfile) {
        self.prefs.memory_profile = profile;
        self.cache.set_profile(profile);
    }

    fn active_tab(&self) -> Option<&DocumentTab> {
        self.tabs.get(self.active_tab_index)
    }

    fn active_tab_mut(&mut self) -> Option<&mut DocumentTab> {
        self.tabs.get_mut(self.active_tab_index)
    }
}

fn sync_tabs_to_ui(window: &AppWindow, state: &AppState) {
    let items: Vec<TabItem> = state
        .tabs
        .iter()
        .enumerate()
        .map(|(idx, tab)| TabItem {
            id: tab.id as i32,
            filename: tab.filename.as_str().into(),
            current_page: tab.current_page as i32,
            page_count: tab.page_count as i32,
            active: idx == state.active_tab_index,
        })
        .collect();

    window.set_tabs(ModelRc::from(Rc::new(VecModel::from(items))));
    window.set_tab_count(state.tabs.len() as i32);

    if let Some(active) = state.active_tab() {
        window.set_active_filename(active.filename.as_str().into());
        window.set_current_page(active.current_page as i32);
        window.set_page_count(active.page_count as i32);
        window.set_zoom_percent((active.zoom * 100.0).round() as i32);
        window.set_rotation_deg(active.rotation_deg);
    }
}

fn main() -> Result<(), slint::PlatformError> {
    let window = AppWindow::new()?;
    let state = Arc::new(Mutex::new(AppState::new()));

    // Initial UI synchronization
    {
        let s = state.lock();
        sync_tabs_to_ui(&window, &s);
        window.set_engine_index(s.prefs.engine.to_index());
        window.set_blue_light_enabled(s.prefs.blue_light_enabled);
        window.set_blue_light_preset_index(1); // Soft
        window.set_blue_light_warmth(s.prefs.blue_light_warmth);
        window.set_blue_light_brightness(s.prefs.blue_light_brightness);
        window.set_tint_entire_window(s.prefs.tint_entire_window);
        window.set_continuous_scroll(s.prefs.continuous_scroll);
        window.set_dual_page(s.prefs.dual_page);
        window.set_invert_pdf(s.prefs.invert_pdf_colors);
        window.set_memory_profile_index(1); // Balanced
    }

    // Toggle Light / Dark chrome (Ctrl+D)
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_toggle_dark_mode(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                s.prefs.theme_mode = match s.prefs.theme_mode {
                    ThemeMode::Light => ThemeMode::Dark,
                    ThemeMode::Dark => ThemeMode::Light,
                };
                w.global::<Theme>()
                    .set_dark_mode(s.prefs.theme_mode == ThemeMode::Dark);
            }
        });
    }

    // Explicit theme mode selection from Settings
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_set_dark_mode(move |dark| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                s.prefs.theme_mode = if dark { ThemeMode::Dark } else { ThemeMode::Light };
                w.global::<Theme>().set_dark_mode(dark);
            }
        });
    }

    // Switch rendering engine (ZPDF default / MuPDF / PDFium)
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_select_engine(move |engine_idx| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                s.switch_engine(EngineKind::from_index(engine_idx));
                w.set_engine_index(engine_idx);
            }
        });
    }

    // Select color theme (Classic / Ember / Indigo / Emerald)
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_select_color_theme(move |theme_idx| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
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

    // Apply Memory & Performance profile
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_select_memory_profile(move |profile_idx| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                let profile = match profile_idx {
                    0 => MemoryProfile::UltraLow,
                    2 => MemoryProfile::Sharp,
                    _ => MemoryProfile::Balanced,
                };
                s.apply_memory_profile(profile);
                w.set_memory_profile_index(profile_idx);
            }
        });
    }

    // Apply Blue Light preset (Ctrl+B toggles filter)
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_select_blue_light_preset(move |preset_idx| {
            if let Some(w) = ui.upgrade() {
                let preset = BlueLightPreset::from_index(preset_idx);
                let (warmth, brightness) = preset.warmth_and_brightness();
                let mut s = st.lock();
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

    // Blue Light toggle switch
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_toggle_blue_light(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                s.prefs.blue_light_enabled = !s.prefs.blue_light_enabled;
                if s.prefs.blue_light_enabled && s.prefs.blue_light_preset == BlueLightPreset::Off {
                    s.prefs.blue_light_preset = BlueLightPreset::Soft;
                    let (warmth, brightness) = BlueLightPreset::Soft.warmth_and_brightness();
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

    // Blue Light slider changes
    {
        let st = Arc::clone(&state);
        window.on_set_blue_light_warmth(move |val| {
            let mut s = st.lock();
            s.prefs.blue_light_warmth = val.clamp(0.0, 1.0);
        });
    }
    {
        let st = Arc::clone(&state);
        window.on_set_blue_light_brightness(move |val| {
            let mut s = st.lock();
            s.prefs.blue_light_brightness = val.clamp(0.5, 1.0);
        });
    }
    {
        let st = Arc::clone(&state);
        window.on_set_tint_entire_window(move |val| {
            let mut s = st.lock();
            s.prefs.tint_entire_window = val;
        });
    }
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_reset_blue_light(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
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
        let st = Arc::clone(&state);
        window.on_toggle_continuous_scroll(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                s.prefs.continuous_scroll = !s.prefs.continuous_scroll;
                w.set_continuous_scroll(s.prefs.continuous_scroll);
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_toggle_dual_page(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                s.prefs.dual_page = !s.prefs.dual_page;
                w.set_dual_page(s.prefs.dual_page);
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_toggle_invert_pdf(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                s.prefs.invert_pdf_colors = !s.prefs.invert_pdf_colors;
                w.set_invert_pdf(s.prefs.invert_pdf_colors);
            }
        });
    }

    // Navigation & zoom actions
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_go_to_page(move |page| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                if let Some(tab) = s.active_tab_mut() {
                    tab.current_page = (page.max(1) as usize).min(tab.page_count.max(1));
                }
                sync_tabs_to_ui(&w, &s);
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_adjust_zoom(move |delta| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                if let Some(tab) = s.active_tab_mut() {
                    tab.zoom = (tab.zoom + delta).clamp(0.4, 3.0);
                }
                sync_tabs_to_ui(&w, &s);
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_set_zoom(move |zoom| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                if let Some(tab) = s.active_tab_mut() {
                    tab.zoom = zoom.clamp(0.4, 3.0);
                }
                sync_tabs_to_ui(&w, &s);
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_rotate_cw(move || {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                if let Some(tab) = s.active_tab_mut() {
                    tab.rotation_deg = (tab.rotation_deg + 90) % 360;
                }
                sync_tabs_to_ui(&w, &s);
            }
        });
    }

    // Multi-tab management
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_select_tab(move |tab_id| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                if let Some(pos) = s.tabs.iter().position(|t| t.id == tab_id as u64) {
                    s.active_tab_index = pos;
                    let keep_id = s.tabs[pos].id;
                    if s.prefs.unload_inactive_tabs {
                        s.cache.evict_inactive_tabs(keep_id);
                    }
                    sync_tabs_to_ui(&w, &s);
                }
            }
        });
    }
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_close_tab(move |tab_id| {
            if let Some(w) = ui.upgrade() {
                let mut s = st.lock();
                if s.tabs.len() > 1 {
                    if let Some(pos) = s.tabs.iter().position(|t| t.id == tab_id as u64) {
                        s.tabs.remove(pos);
                        s.cache.evict_inactive_tabs(
                            s.tabs
                                .get(s.active_tab_index.min(s.tabs.len() - 1))
                                .map(|t| t.id)
                                .unwrap_or(0),
                        );
                        if s.active_tab_index >= s.tabs.len() {
                            s.active_tab_index = s.tabs.len() - 1;
                        }
                        sync_tabs_to_ui(&w, &s);
                    }
                }
            }
        });
    }

    // Open PDF file dialog (Ctrl+O)
    {
        let ui = window.as_weak();
        let st = Arc::clone(&state);
        window.on_open_pdf(move || {
            if let Some(path) = rfd::FileDialog::new()
                .add_filter("PDF Documents", &["pdf"])
                .pick_file()
            {
                if let Some(w) = ui.upgrade() {
                    let filename = path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("Document.pdf")
                        .to_string();
                    let mut s = st.lock();
                    let id = s.next_tab_id;
                    s.next_tab_id += 1;
                    let page_count = 1; // Real PDF backends return exact page count via engine.open()
                    s.tabs.push(DocumentTab {
                        id,
                        filename: filename.clone(),
                        path: Some(path),
                        current_page: 1,
                        page_count,
                        zoom: 1.0,
                        rotation_deg: 0,
                        bookmarks: vec![],
                        outline: vec![],
                        attachments: vec![],
                        properties: DocumentProperties {
                            title: filename,
                            creator: format!("Jelly Reader ({})", s.prefs.engine.label()),
                            pdf_version: "1.7".into(),
                            page_size: "Letter (8.5 × 11 in)".into(),
                            file_size_label: "—".into(),
                            page_count,
                            ..Default::default()
                        },
                    });
                    s.active_tab_index = s.tabs.len() - 1;
                    sync_tabs_to_ui(&w, &s);
                }
            }
        });
    }

    window.run()
}
