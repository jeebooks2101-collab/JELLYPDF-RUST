use crate::models::{DocumentProperties, EngineKind, HighlightRect, OutlineEntry, SearchHit};
use pdfium_render::prelude::*;
use std::path::Path;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum PdfError {
    #[error("PDFium runtime (pdfium.dll) was not found next to jelly-reader.exe: {0}")]
    LibraryUnavailable(String),
    #[error("Failed to open PDF file: {0}")]
    OpenFailed(String),
    #[error("Page {0} out of bounds (total: {1})")]
    PageOutOfBounds(usize, usize),
    #[error("Rendering failed: {0}")]
    RenderFailed(String),
}

/// RGBA8 rasterized bitmap returned by any PDF rendering backend.
#[derive(Debug, Clone)]
pub struct RenderedPage {
    pub width: u32,
    pub height: u32,
    pub rgba: Vec<u8>,
}

impl RenderedPage {
    pub fn byte_len(&self) -> usize {
        self.rgba.len()
    }
}

/// One matched occurrence on a single PDF page with its line-merged highlight boxes.
#[derive(Debug, Clone)]
pub struct PageMatch {
    pub rects: Vec<HighlightRect>,
    pub snippet: String,
}

/// Shared trait implemented by PDFium, MuPDF, and ZPDF backends.
pub trait PdfBackend {
    fn engine_kind(&self) -> EngineKind;
    fn page_count(&self) -> usize;
    fn outline(&self) -> &[OutlineEntry];
    fn properties(&self) -> &DocumentProperties;
    fn render_raw_page(
        &self,
        page_index_0: usize,
        target_width: i32,
    ) -> Result<RenderedPage, PdfError>;
    fn search(&self, query: &str, match_case: bool, max_hits: usize) -> Vec<SearchHit>;
    fn page_match_rects(
        &self,
        page_index_0: usize,
        query: &str,
        match_case: bool,
    ) -> Vec<Vec<HighlightRect>>;
}

/// Reports whether a given rendering backend is compiled into this binary.
pub fn is_engine_compiled(kind: EngineKind) -> bool {
    match kind {
        EngineKind::Pdfium => true,
        EngineKind::Zpdf => cfg!(feature = "engine-zpdf"),
        EngineKind::MuPdf => cfg!(feature = "engine-mupdf"),
    }
}

/// Initialize the bundled PDFium library once (searches exe dir, cwd, then system path).
pub fn init_pdfium() -> Result<&'static Pdfium, PdfError> {
    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()));

    let bindings = exe_dir
        .as_deref()
        .and_then(|dir| {
            Pdfium::bind_to_library(Pdfium::pdfium_platform_library_name_at_path(dir)).ok()
        })
        .or_else(|| {
            Pdfium::bind_to_library(Pdfium::pdfium_platform_library_name_at_path("./")).ok()
        })
        .or_else(|| Pdfium::bind_to_system_library().ok())
        .ok_or_else(|| {
            PdfError::LibraryUnavailable("Place pdfium.dll in the application folder".into())
        })?;

    Ok(Box::leak(Box::new(Pdfium::new(bindings))))
}

/// Open a PDF with the requested engine (using native ZPDF / MuPDF when compiled in,
/// otherwise falling back cleanly to PDFium so every document still opens smoothly).
pub fn open_document(
    pdfium: Option<&'static Pdfium>,
    path: &Path,
    requested_engine: EngineKind,
) -> Result<Box<dyn PdfBackend>, PdfError> {
    match requested_engine {
        EngineKind::Zpdf => {
            #[cfg(feature = "engine-zpdf")]
            {
                return Ok(Box::new(ZpdfBackend::open(path)?));
            }
            #[cfg(not(feature = "engine-zpdf"))]
            {
                let p = pdfium.ok_or_else(|| {
                    PdfError::LibraryUnavailable(
                        "Rebuild with --features engine-zpdf or place pdfium.dll next to the exe"
                            .into(),
                    )
                })?;
                Ok(Box::new(PdfiumBackend::open(p, path, EngineKind::Zpdf, false)?))
            }
        }
        EngineKind::MuPdf => {
            #[cfg(feature = "engine-mupdf")]
            {
                return Ok(Box::new(MuPdfBackend::open(path)?));
            }
            #[cfg(not(feature = "engine-mupdf"))]
            {
                let p = pdfium.ok_or_else(|| {
                    PdfError::LibraryUnavailable(
                        "Rebuild with --features engine-mupdf or place pdfium.dll next to the exe"
                            .into(),
                    )
                })?;
                Ok(Box::new(PdfiumBackend::open(p, path, EngineKind::MuPdf, false)?))
            }
        }
        EngineKind::Pdfium => {
            let p = pdfium.ok_or_else(|| {
                PdfError::LibraryUnavailable("Place pdfium.dll in the application folder".into())
            })?;
            Ok(Box::new(PdfiumBackend::open(p, path, EngineKind::Pdfium, true)?))
        }
    }
}

/// Apply search highlight boxes (yellow for all hits, orange for active hit), night invert,
/// and 90°/180°/270° rotation onto a raw unrotated RGBA8 page bitmap.
pub fn apply_highlights_and_transform(
    raw: &RenderedPage,
    all_match_rects: &[Vec<HighlightRect>],
    active_occurrence: Option<usize>,
    rotation_deg: i32,
    invert_colors: bool,
) -> RenderedPage {
    let norm_rot = ((rotation_deg % 360) + 360) % 360;
    let has_hl = !all_match_rects.is_empty();

    if !has_hl && !invert_colors && norm_rot == 0 {
        return raw.clone();
    }

    let width = raw.width;
    let height = raw.height;
    let mut rgba = raw.rgba.clone();

    // True multiply highlighter blend keeps black PDF text razor-sharp and readable!
    if has_hl && width > 0 && height > 0 {
        for (occ_idx, rects) in all_match_rects.iter().enumerate() {
            let is_active = active_occurrence == Some(occ_idx);
            let (hl_r, hl_g, hl_b, alpha) = if is_active {
                (255.0_f32, 138.0_f32, 0.0_f32, 0.62_f32) // Vivid orange active hit
            } else {
                (255.0_f32, 224.0_f32, 48.0_f32, 0.52_f32) // Warm canary yellow hit
            };

            for rect in rects {
                let x0 = ((rect.left * width as f32).floor() as i32).clamp(0, width as i32 - 1) as u32;
                let y0 = ((rect.top * height as f32).floor() as i32).clamp(0, height as i32 - 1) as u32;
                let x1 = ((rect.right * width as f32).ceil() as i32).clamp(0, width as i32) as u32;
                let y1 = ((rect.bottom * height as f32).ceil() as i32).clamp(0, height as i32) as u32;

                for y in y0..y1 {
                    let row_start = (y * width) as usize;
                    for x in x0..x1 {
                        let i = (row_start + x as usize) * 4;
                        let dr = rgba[i] as f32;
                        let dg = rgba[i + 1] as f32;
                        let db = rgba[i + 2] as f32;

                        // Multiply blend preserves dark ink contrast under highlighter wash
                        let mr = (dr * hl_r) / 255.0;
                        let mg = (dg * hl_g) / 255.0;
                        let mb = (db * hl_b) / 255.0;

                        rgba[i] = (mr * alpha + dr * (1.0 - alpha)).round().clamp(0.0, 255.0) as u8;
                        rgba[i + 1] =
                            (mg * alpha + dg * (1.0 - alpha)).round().clamp(0.0, 255.0) as u8;
                        rgba[i + 2] =
                            (mb * alpha + db * (1.0 - alpha)).round().clamp(0.0, 255.0) as u8;
                    }
                }
            }
        }
    }

    if invert_colors {
        for px in rgba.chunks_exact_mut(4) {
            px[0] = 255 - px[0];
            px[1] = 255 - px[1];
            px[2] = 255 - px[2];
        }
    }

    let (final_w, final_h, final_rgba) = match norm_rot {
        90 => rotate_90_cw(width, height, &rgba),
        180 => rotate_180(width, height, &rgba),
        270 => rotate_270_cw(width, height, &rgba),
        _ => (width, height, rgba),
    };

    RenderedPage {
        width: final_w,
        height: final_h,
        rgba: final_rgba,
    }
}

// ============================================================================
// 1. PDFium Backend (Default — compiled & verified on Windows 11 MSVC)
// ============================================================================
pub struct PdfiumBackend {
    doc: PdfDocument<'static>,
    kind: EngineKind,
    pub page_count: usize,
    pub outline: Vec<OutlineEntry>,
    pub properties: DocumentProperties,
}

impl PdfiumBackend {
    pub fn open(
        pdfium: &'static Pdfium,
        path: &Path,
        requested_kind: EngineKind,
        is_native_match: bool,
    ) -> Result<Self, PdfError> {
        let meta = std::fs::metadata(path)
            .map_err(|e| PdfError::OpenFailed(format!("{}: {}", path.display(), e)))?;

        let doc = pdfium
            .load_pdf_from_file(path, None)
            .map_err(|e| PdfError::OpenFailed(e.to_string()))?;

        let page_count = doc.pages().len() as usize;
        if page_count == 0 {
            return Err(PdfError::OpenFailed("PDF contains no pages".into()));
        }

        let page_size = doc
            .pages()
            .get(0)
            .map(|p| format!("{:.0} × {:.0} pt", p.width().value, p.height().value))
            .unwrap_or_else(|_| "Standard".into());

        let filename = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("Document.pdf")
            .to_string();

        let title = doc
            .metadata()
            .get(PdfDocumentMetadataTagType::Title)
            .map(|t| t.value().to_string())
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| filename.clone());

        let author = doc
            .metadata()
            .get(PdfDocumentMetadataTagType::Author)
            .map(|t| t.value().to_string())
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "Unknown".into());

        let file_size_label = format_file_size(meta.len());

        let mut outline = Vec::new();
        for bookmark in doc.bookmarks().iter().take(250) {
            if let Some(title) = bookmark.title() {
                let page_1based = bookmark
                    .destination()
                    .and_then(|dest| dest.page_index().ok())
                    .map(|idx| idx as usize + 1)
                    .unwrap_or(1);
                outline.push(OutlineEntry {
                    title,
                    page: page_1based.min(page_count),
                    depth: 0,
                });
            }
        }

        let creator = if is_native_match {
            "Jelly Reader (PDFium native)".to_string()
        } else {
            format!(
                "Jelly Reader (PDFium fallback — {} feature not compiled)",
                requested_kind.label()
            )
        };

        let properties = DocumentProperties {
            title,
            author,
            creator,
            pdf_version: format!("{:?}", doc.version()),
            page_size,
            file_size_label,
            page_count,
        };

        Ok(Self {
            doc,
            kind: requested_kind,
            page_count,
            outline,
            properties,
        })
    }

    fn extract_page_matches(
        &self,
        page_index_0: usize,
        query: &str,
        match_case: bool,
        max_matches: usize,
    ) -> Vec<PageMatch> {
        let needle_raw = query.trim();
        if needle_raw.is_empty() || page_index_0 >= self.page_count {
            return Vec::new();
        }
        let needle_chars: Vec<char> = if match_case {
            needle_raw.chars().collect()
        } else {
            needle_raw.chars().flat_map(|c| c.to_lowercase()).collect()
        };
        if needle_chars.is_empty() {
            return Vec::new();
        }

        let Ok(page) = self.doc.pages().get(page_index_0 as u16) else {
            return Vec::new();
        };
        let page_w = page.width().value.max(1.0);
        let page_h = page.height().value.max(1.0);

        let Ok(text_obj) = page.text() else {
            return Vec::new();
        };

        // Keep original chars, lowered/comparison chars, and normalized top-down boxes in 1-to-1 lockstep
        let mut display_chars: Vec<char> = Vec::new();
        let mut hay_chars: Vec<char> = Vec::new();
        let mut char_boxes: Vec<[f32; 4]> = Vec::new();

        for ch in text_obj.chars().iter() {
            let Some(c) = ch.unicode_char() else {
                continue;
            };
            let rect = ch
                .loose_bounds()
                .ok()
                .map(|r| {
                    let l = (r.left().value / page_w).clamp(0.0, 1.0);
                    let r_x = (r.right().value / page_w).clamp(0.0, 1.0);
                    let t = (1.0 - r.top().value / page_h).clamp(0.0, 1.0);
                    let b = (1.0 - r.bottom().value / page_h).clamp(0.0, 1.0);
                    [l.min(r_x), t.min(b), l.max(r_x), t.max(b)]
                })
                .unwrap_or([0.0, 0.0, 0.0, 0.0]);

            if match_case {
                display_chars.push(c);
                hay_chars.push(c);
                char_boxes.push(rect);
            } else {
                for lc in c.to_lowercase() {
                    display_chars.push(c);
                    hay_chars.push(lc);
                    char_boxes.push(rect);
                }
            }
        }

        let nlen = needle_chars.len();
        if hay_chars.len() < nlen {
            return Vec::new();
        }

        let mut matches = Vec::new();
        let mut i = 0usize;
        while i + nlen <= hay_chars.len() && matches.len() < max_matches {
            if hay_chars[i..i + nlen] == needle_chars[..] {
                let rects = merge_char_boxes(&char_boxes[i..i + nlen]);
                let snippet = build_snippet_from_chars(&display_chars, i, nlen);
                matches.push(PageMatch { rects, snippet });
                i += nlen;
            } else {
                i += 1;
            }
        }
        matches
    }
}

impl PdfBackend for PdfiumBackend {
    fn engine_kind(&self) -> EngineKind {
        self.kind
    }

    fn page_count(&self) -> usize {
        self.page_count
    }

    fn outline(&self) -> &[OutlineEntry] {
        &self.outline
    }

    fn properties(&self) -> &DocumentProperties {
        &self.properties
    }

    fn render_raw_page(
        &self,
        page_index_0: usize,
        target_width: i32,
    ) -> Result<RenderedPage, PdfError> {
        if page_index_0 >= self.page_count {
            return Err(PdfError::PageOutOfBounds(page_index_0 + 1, self.page_count));
        }

        let page = self
            .doc
            .pages()
            .get(page_index_0 as u16)
            .map_err(|e| PdfError::RenderFailed(e.to_string()))?;

        let clamped_w = target_width.clamp(80, 3200);
        let config = PdfRenderConfig::new()
            .set_target_width(clamped_w)
            .set_maximum_height(4096)
            .render_form_data(true)
            .render_annotations(true);

        let bitmap = page
            .render_with_config(&config)
            .map_err(|e| PdfError::RenderFailed(e.to_string()))?;

        Ok(RenderedPage {
            width: bitmap.width() as u32,
            height: bitmap.height() as u32,
            rgba: bitmap.as_rgba_bytes(),
        })
    }

    fn search(&self, query: &str, match_case: bool, max_hits: usize) -> Vec<SearchHit> {
        let mut hits = Vec::new();
        for idx in 0..self.page_count {
            if hits.len() >= max_hits {
                break;
            }
            let remaining = max_hits - hits.len();
            let page_matches = self.extract_page_matches(idx, query, match_case, remaining);
            for (occ_idx, pm) in page_matches.into_iter().enumerate() {
                hits.push(SearchHit {
                    page: idx + 1,
                    occurrence_on_page: occ_idx,
                    snippet: pm.snippet,
                });
            }
        }
        hits
    }

    fn page_match_rects(
        &self,
        page_index_0: usize,
        query: &str,
        match_case: bool,
    ) -> Vec<Vec<HighlightRect>> {
        self.extract_page_matches(page_index_0, query, match_case, 500)
            .into_iter()
            .map(|m| m.rects)
            .collect()
    }
}

// ============================================================================
// 2. MuPDF Backend (Optional: enable with `--features engine-mupdf`)
//    NOTE: MuPDF is AGPL-3.0 licensed and requires MSVC C compiler on Windows.
// ============================================================================
#[cfg(feature = "engine-mupdf")]
pub struct MuPdfBackend {
    doc: mupdf::Document,
    pub page_count: usize,
    pub outline: Vec<OutlineEntry>,
    pub properties: DocumentProperties,
}

#[cfg(feature = "engine-mupdf")]
impl MuPdfBackend {
    pub fn open(path: &Path) -> Result<Self, PdfError> {
        let meta = std::fs::metadata(path)
            .map_err(|e| PdfError::OpenFailed(format!("{}: {}", path.display(), e)))?;
        let path_str = path
            .to_str()
            .ok_or_else(|| PdfError::OpenFailed("Invalid UTF-8 path".into()))?;
        let doc = mupdf::Document::open(path_str)
            .map_err(|e| PdfError::OpenFailed(format!("MuPDF open failed: {}", e)))?;
        let page_count = doc
            .page_count()
            .map_err(|e| PdfError::OpenFailed(e.to_string()))?
            .max(0) as usize;
        if page_count == 0 {
            return Err(PdfError::OpenFailed("PDF contains no pages".into()));
        }

        let page_size = doc
            .load_page(0)
            .and_then(|p| p.bounds())
            .map(|b| format!("{:.0} × {:.0} pt", (b.x1 - b.x0).abs(), (b.y1 - b.y0).abs()))
            .unwrap_or_else(|_| "Standard".into());

        let filename = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("Document.pdf")
            .to_string();

        let title = doc
            .metadata(mupdf::MetadataName::Title)
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| filename.clone());
        let author = doc
            .metadata(mupdf::MetadataName::Author)
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "Unknown".into());
        let pdf_version = doc
            .metadata(mupdf::MetadataName::Format)
            .ok()
            .unwrap_or_else(|| "PDF".into());

        let mut outline = Vec::new();
        if let Ok(items) = doc.outlines() {
            for item in items.into_iter().take(250) {
                let p = item.page.unwrap_or(0) as usize + 1;
                outline.push(OutlineEntry {
                    title: item.title,
                    page: p.min(page_count),
                    depth: 0,
                });
            }
        }

        let properties = DocumentProperties {
            title,
            author,
            creator: "Jelly Reader (MuPDF native)".to_string(),
            pdf_version,
            page_size,
            file_size_label: format_file_size(meta.len()),
            page_count,
        };

        Ok(Self {
            doc,
            page_count,
            outline,
            properties,
        })
    }
}

#[cfg(feature = "engine-mupdf")]
impl PdfBackend for MuPdfBackend {
    fn engine_kind(&self) -> EngineKind {
        EngineKind::MuPdf
    }

    fn page_count(&self) -> usize {
        self.page_count
    }

    fn outline(&self) -> &[OutlineEntry] {
        &self.outline
    }

    fn properties(&self) -> &DocumentProperties {
        &self.properties
    }

    fn render_raw_page(
        &self,
        page_index_0: usize,
        target_width: i32,
    ) -> Result<RenderedPage, PdfError> {
        let page = self
            .doc
            .load_page(page_index_0 as i32)
            .map_err(|e| PdfError::RenderFailed(e.to_string()))?;
        let bounds = page
            .bounds()
            .map_err(|e| PdfError::RenderFailed(e.to_string()))?;
        let base_w = (bounds.x1 - bounds.x0).abs().max(1.0);
        let scale = (target_width.clamp(80, 3200) as f32) / base_w;

        let matrix = mupdf::Matrix::new_scale(scale, scale);
        let cs = mupdf::Colorspace::device_rgb();
        let pixmap = page
            .to_pixmap(&matrix, &cs, false, true)
            .map_err(|e| PdfError::RenderFailed(e.to_string()))?;

        let w = pixmap.width();
        let h = pixmap.height();
        let stride = pixmap.stride() as usize;
        let n = pixmap.n() as usize;
        let samples = pixmap.samples();

        let mut rgba = Vec::with_capacity((w * h * 4) as usize);
        for y in 0..h as usize {
            let row = &samples[y * stride..];
            for x in 0..w as usize {
                let px = &row[x * n..];
                rgba.push(px[0]);
                rgba.push(if n > 1 { px[1] } else { px[0] });
                rgba.push(if n > 2 { px[2] } else { px[0] });
                rgba.push(255);
            }
        }

        Ok(RenderedPage {
            width: w,
            height: h,
            rgba,
        })
    }

    fn search(&self, query: &str, _match_case: bool, max_hits: usize) -> Vec<SearchHit> {
        let q = query.trim();
        if q.is_empty() {
            return Vec::new();
        }
        let mut hits = Vec::new();
        for idx in 0..self.page_count {
            if hits.len() >= max_hits {
                break;
            }
            let Ok(page) = self.doc.load_page(idx as i32) else {
                continue;
            };
            let cap = (max_hits - hits.len()).min(256) as u32;
            if let Ok(quads) = page.search(q, cap) {
                for occ in 0..quads.len() {
                    hits.push(SearchHit {
                        page: idx + 1,
                        occurrence_on_page: occ,
                        snippet: format!("Match #{} on page {} for \"{}\"", occ + 1, idx + 1, q),
                    });
                }
            }
        }
        hits
    }

    fn page_match_rects(
        &self,
        page_index_0: usize,
        query: &str,
        _match_case: bool,
    ) -> Vec<Vec<HighlightRect>> {
        let q = query.trim();
        if q.is_empty() {
            return Vec::new();
        }
        let Ok(page) = self.doc.load_page(page_index_0 as i32) else {
            return Vec::new();
        };
        let Ok(bounds) = page.bounds() else {
            return Vec::new();
        };
        let pw = (bounds.x1 - bounds.x0).abs().max(1.0);
        let ph = (bounds.y1 - bounds.y0).abs().max(1.0);

        let Ok(quads) = page.search(q, 500) else {
            return Vec::new();
        };

        quads
            .into_iter()
            .map(|qd| {
                let l = qd.ul.x.min(qd.ll.x) / pw;
                let r = qd.ur.x.max(qd.lr.x) / pw;
                let t = qd.ul.y.min(qd.ur.y) / ph;
                let b = qd.ll.y.max(qd.lr.y) / ph;
                vec![HighlightRect {
                    left: l.clamp(0.0, 1.0),
                    top: t.clamp(0.0, 1.0),
                    right: r.clamp(0.0, 1.0),
                    bottom: b.clamp(0.0, 1.0),
                }]
            })
            .collect()
    }
}

// ============================================================================
// 3. ZPDF Backend (Optional pure-Rust: enable with `--features engine-zpdf`)
//    Zero C/C++ dependencies (https://github.com/Xero-Team/zpdf)
// ============================================================================
#[cfg(feature = "engine-zpdf")]
pub struct ZpdfBackend {
    doc: zpdf::Document,
    pub page_count: usize,
    pub outline: Vec<OutlineEntry>,
    pub properties: DocumentProperties,
}

#[cfg(feature = "engine-zpdf")]
impl ZpdfBackend {
    pub fn open(path: &Path) -> Result<Self, PdfError> {
        let meta = std::fs::metadata(path)
            .map_err(|e| PdfError::OpenFailed(format!("{}: {}", path.display(), e)))?;
        let doc = zpdf::Document::open(path)
            .map_err(|e| PdfError::OpenFailed(format!("ZPDF open failed: {}", e)))?;
        let page_count = doc.page_count();
        if page_count == 0 {
            return Err(PdfError::OpenFailed("PDF contains no pages".into()));
        }
        let filename = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("Document.pdf")
            .to_string();
        let properties = DocumentProperties {
            title: filename,
            author: "Unknown".into(),
            creator: "Jelly Reader (ZPDF pure Rust)".to_string(),
            pdf_version: "PDF".into(),
            page_size: "Standard".into(),
            file_size_label: format_file_size(meta.len()),
            page_count,
        };
        Ok(Self {
            doc,
            page_count,
            outline: Vec::new(),
            properties,
        })
    }
}

#[cfg(feature = "engine-zpdf")]
impl PdfBackend for ZpdfBackend {
    fn engine_kind(&self) -> EngineKind {
        EngineKind::Zpdf
    }

    fn page_count(&self) -> usize {
        self.page_count
    }

    fn outline(&self) -> &[OutlineEntry] {
        &self.outline
    }

    fn properties(&self) -> &DocumentProperties {
        &self.properties
    }

    fn render_raw_page(
        &self,
        page_index_0: usize,
        target_width: i32,
    ) -> Result<RenderedPage, PdfError> {
        let page = self
            .doc
            .page(page_index_0)
            .map_err(|e| PdfError::RenderFailed(e.to_string()))?;
        let dpi = ((target_width.clamp(80, 3200) as f32) / 8.5).clamp(36.0, 300.0);
        let pixmap = page
            .render_to_pixmap(dpi)
            .map_err(|e| PdfError::RenderFailed(e.to_string()))?;
        Ok(RenderedPage {
            width: pixmap.width(),
            height: pixmap.height(),
            rgba: pixmap.data().to_vec(),
        })
    }

    fn search(&self, query: &str, match_case: bool, max_hits: usize) -> Vec<SearchHit> {
        let q = query.trim();
        if q.is_empty() {
            return Vec::new();
        }
        let needle = if match_case {
            q.to_string()
        } else {
            q.to_lowercase()
        };
        let mut hits = Vec::new();
        for idx in 0..self.page_count {
            if hits.len() >= max_hits {
                break;
            }
            if let Ok(page) = self.doc.page(idx) {
                if let Ok(text) = page.extract_text() {
                    let hay = if match_case {
                        text.clone()
                    } else {
                        text.to_lowercase()
                    };
                    let mut off = 0usize;
                    let mut occ = 0usize;
                    while off < hay.len() && hits.len() < max_hits {
                        let Some(rel) = hay[off..].find(&needle) else {
                            break;
                        };
                        let pos = off + rel;
                        hits.push(SearchHit {
                            page: idx + 1,
                            occurrence_on_page: occ,
                            snippet: build_snippet_bytes(&text, pos, needle.len()),
                        });
                        occ += 1;
                        off = pos + needle.len().max(1);
                    }
                }
            }
        }
        hits
    }

    fn page_match_rects(
        &self,
        _page_index_0: usize,
        _query: &str,
        _match_case: bool,
    ) -> Vec<Vec<HighlightRect>> {
        Vec::new()
    }
}

// ============================================================================
// Shared geometry, snippet, and pixel helpers
// ============================================================================
fn merge_char_boxes(boxes: &[[f32; 4]]) -> Vec<HighlightRect> {
    let mut rects: Vec<HighlightRect> = Vec::new();
    let pad_x = 0.0020_f32;
    let pad_y = 0.0018_f32;

    for b in boxes {
        // Ignore zero-area whitespace/control boxes
        if b[2] <= b[0] && b[3] <= b[1] {
            continue;
        }
        if let Some(last) = rects.last_mut() {
            let same_line = (b[1] - last.top).abs() <= 0.014 && (b[3] - last.bottom).abs() <= 0.014;
            if same_line {
                last.left = last.left.min(b[0]);
                last.top = last.top.min(b[1]);
                last.right = last.right.max(b[2]);
                last.bottom = last.bottom.max(b[3]);
                continue;
            }
        }
        rects.push(HighlightRect {
            left: b[0],
            top: b[1],
            right: b[2],
            bottom: b[3],
        });
    }

    for r in &mut rects {
        r.left = (r.left - pad_x).clamp(0.0, 1.0);
        r.top = (r.top - pad_y).clamp(0.0, 1.0);
        r.right = (r.right + pad_x).clamp(0.0, 1.0);
        r.bottom = (r.bottom + pad_y).clamp(0.0, 1.0);
    }
    rects
}

fn build_snippet_from_chars(chars: &[char], match_start: usize, match_len: usize) -> String {
    let start = match_start.saturating_sub(26);
    let end = (match_start + match_len + 40).min(chars.len());
    let raw: String = chars[start..end].iter().collect();
    let cleaned = raw
        .replace('\r', " ")
        .replace('\n', " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let prefix = if start > 0 { "…" } else { "" };
    let suffix = if end < chars.len() { "…" } else { "" };
    format!("{}{}{}", prefix, cleaned, suffix)
}

#[allow(dead_code)]
fn build_snippet_bytes(text: &str, byte_pos: usize, match_len: usize) -> String {
    let mut start = byte_pos.saturating_sub(28);
    while start > 0 && !text.is_char_boundary(start) {
        start -= 1;
    }
    let mut end = (byte_pos + match_len + 42).min(text.len());
    while end < text.len() && !text.is_char_boundary(end) {
        end += 1;
    }
    let cleaned = text[start..end]
        .replace('\r', " ")
        .replace('\n', " ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let prefix = if start > 0 { "…" } else { "" };
    let suffix = if end < text.len() { "…" } else { "" };
    format!("{}{}{}", prefix, cleaned, suffix)
}

fn format_file_size(bytes: u64) -> String {
    const KB: f64 = 1024.0;
    const MB: f64 = 1024.0 * 1024.0;
    let b = bytes as f64;
    if b >= MB {
        format!("{:.1} MB", b / MB)
    } else if b >= KB {
        format!("{:.0} KB", b / KB)
    } else {
        format!("{} B", bytes)
    }
}

fn rotate_90_cw(w: u32, h: u32, src: &[u8]) -> (u32, u32, Vec<u8>) {
    let mut dst = vec![0u8; src.len()];
    let nw = h;
    for y in 0..h {
        for x in 0..w {
            let si = ((y * w + x) * 4) as usize;
            let dx = h - 1 - y;
            let dy = x;
            let di = ((dy * nw + dx) * 4) as usize;
            dst[di..di + 4].copy_from_slice(&src[si..si + 4]);
        }
    }
    (nw, w, dst)
}

fn rotate_180(w: u32, h: u32, src: &[u8]) -> (u32, u32, Vec<u8>) {
    let mut dst = vec![0u8; src.len()];
    let pixels = (w * h) as usize;
    for i in 0..pixels {
        let si = i * 4;
        let di = (pixels - 1 - i) * 4;
        dst[di..di + 4].copy_from_slice(&src[si..si + 4]);
    }
    (w, h, dst)
}

fn rotate_270_cw(w: u32, h: u32, src: &[u8]) -> (u32, u32, Vec<u8>) {
    let mut dst = vec![0u8; src.len()];
    let nw = h;
    for y in 0..h {
        for x in 0..w {
            let si = ((y * w + x) * 4) as usize;
            let dx = y;
            let dy = w - 1 - x;
            let di = ((dy * nw + dx) * 4) as usize;
            dst[di..di + 4].copy_from_slice(&src[si..si + 4]);
        }
    }
    (nw, w, dst)
}
