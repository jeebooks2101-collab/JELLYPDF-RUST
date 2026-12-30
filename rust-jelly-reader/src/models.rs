use serde::{Deserialize, Serialize};
use std::path::PathBuf;

/// Selectable PDF rendering backend. Defaults to `Zpdf` as requested.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default, Serialize, Deserialize)]
pub enum EngineKind {
    #[default]
    Zpdf,
    MuPdf,
    Pdfium,
}

impl EngineKind {
    pub fn label(self) -> &'static str {
        match self {
            Self::Zpdf => "ZPDF",
            Self::MuPdf => "MuPDF",
            Self::Pdfium => "PDFium",
        }
    }

    pub fn from_index(idx: i32) -> Self {
        match idx {
            1 => Self::MuPdf,
            2 => Self::Pdfium,
            _ => Self::Zpdf,
        }
    }

    pub fn to_index(self) -> i32 {
        match self {
            Self::Zpdf => 0,
            Self::MuPdf => 1,
            Self::Pdfium => 2,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub enum ThemeMode {
    #[default]
    Light,
    Dark,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub enum ColorTheme {
    #[default]
    Classic,
    Ember,
    Indigo,
    Emerald,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub enum MemoryProfile {
    UltraLow,
    #[default]
    Balanced,
    Sharp,
}

impl MemoryProfile {
    pub fn dpr_scale(self) -> f32 {
        match self {
            Self::UltraLow => 1.0,
            Self::Balanced => 1.5,
            Self::Sharp => 2.0,
        }
    }

    pub fn max_cached_pages(self) -> usize {
        match self {
            Self::UltraLow => 8,
            Self::Balanced => 24,
            Self::Sharp => 64,
        }
    }

    pub fn max_cached_thumbnails(self) -> usize {
        match self {
            Self::UltraLow => 24,
            Self::Balanced => 96,
            Self::Sharp => 256,
        }
    }

    pub fn max_cache_bytes(self) -> usize {
        match self {
            Self::UltraLow => 48 * 1024 * 1024,
            Self::Balanced => 192 * 1024 * 1024,
            Self::Sharp => 448 * 1024 * 1024,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub enum BlueLightPreset {
    #[default]
    Off,
    Soft,
    Reading,
    Amber,
    Night,
}

impl BlueLightPreset {
    pub fn warmth_and_brightness(self) -> (f32, f32) {
        match self {
            Self::Off => (0.0, 1.0),
            Self::Soft => (0.20, 0.96),
            Self::Reading => (0.45, 0.90),
            Self::Amber => (0.70, 0.84),
            Self::Night => (0.90, 0.68),
        }
    }

    pub fn from_index(idx: i32) -> Self {
        match idx {
            1 => Self::Soft,
            2 => Self::Reading,
            3 => Self::Amber,
            4 => Self::Night,
            _ => Self::Off,
        }
    }

    pub fn to_index(self) -> i32 {
        match self {
            Self::Off => 0,
            Self::Soft => 1,
            Self::Reading => 2,
            Self::Amber => 3,
            Self::Night => 4,
        }
    }
}

#[derive(Debug, Clone, Default)]
pub struct OutlineEntry {
    pub title: String,
    pub page: usize, // 1-indexed
    pub depth: usize,
}

/// Normalized (0.0..=1.0, top-down) highlight box on an unrotated page.
#[derive(Debug, Clone, Copy, Default)]
pub struct HighlightRect {
    pub left: f32,
    pub top: f32,
    pub right: f32,
    pub bottom: f32,
}

#[derive(Debug, Clone, Default)]
pub struct SearchHit {
    pub page: usize,               // 1-indexed
    pub occurrence_on_page: usize, // 0-indexed match index within that page
    pub snippet: String,
}

#[derive(Debug, Clone, Default)]
pub struct DocumentProperties {
    pub title: String,
    pub author: String,
    pub creator: String,
    pub pdf_version: String,
    pub page_size: String,
    pub file_size_label: String,
    pub page_count: usize,
}

#[derive(Debug, Clone)]
pub struct DocumentTab {
    pub id: u64,
    pub filename: String,
    pub path: PathBuf,
    pub current_page: usize, // 1-indexed
    pub page_count: usize,
    pub zoom: f32,
    pub rotation_deg: i32,
    pub bookmarks: Vec<usize>,
    pub outline: Vec<OutlineEntry>,
    pub properties: DocumentProperties,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppPreferences {
    pub engine: EngineKind,
    pub theme_mode: ThemeMode,
    pub color_theme: ColorTheme,
    pub memory_profile: MemoryProfile,
    pub unload_offscreen_pages: bool,
    pub unload_unused_thumbnails: bool,
    pub unload_inactive_tabs: bool,
    pub continuous_scroll: bool,
    pub pages_per_view: usize, // 1, 2, 3, or 4 consecutive pages side-by-side
    pub invert_pdf_colors: bool,
    pub blue_light_enabled: bool,
    pub blue_light_preset: BlueLightPreset,
    pub blue_light_warmth: f32,
    pub blue_light_brightness: f32,
    pub tint_entire_window: bool,
}

impl Default for AppPreferences {
    fn default() -> Self {
        Self {
            engine: EngineKind::Zpdf, // ZPDF selected by default
            theme_mode: ThemeMode::Light,
            color_theme: ColorTheme::Classic,
            memory_profile: MemoryProfile::Balanced,
            unload_offscreen_pages: true,
            unload_unused_thumbnails: true,
            unload_inactive_tabs: true,
            continuous_scroll: true,
            pages_per_view: 1,
            invert_pdf_colors: false,
            blue_light_enabled: false,
            blue_light_preset: BlueLightPreset::Off,
            blue_light_warmth: 0.20,
            blue_light_brightness: 0.96,
            tint_entire_window: true,
        }
    }
}
