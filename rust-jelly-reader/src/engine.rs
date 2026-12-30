use crate::models::{DocumentProperties, EngineKind, OutlineEntry, SearchHit};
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

/// RGBA8 rasterized bitmap returned by the PDF rendering engine.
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

/// Real native PDF document handle powered by PDFium under ZPDF / MuPDF / PDFium profiles.
pub struct RealPdfDocument {
    doc: PdfDocument<'static>,
    pub page_count: usize,
    pub outline: Vec<OutlineEntry>,
    pub properties: DocumentProperties,
}

impl RealPdfDocument {
    pub fn open(
        pdfium: &'static Pdfium,
        path: &Path,
        engine: EngineKind,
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

        // First page dimensions for metadata
        let page_size = doc
            .pages()
            .get(0)
            .map(|p| {
                format!(
                    "{:.0} × {:.0} pt",
                    p.width().value,
                    p.height().value
                )
            })
            .unwrap_or_else(|_| "Standard".into());

        // Metadata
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

        // Extract top-level bookmarks/outline (capped cleanly for huge textbooks)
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

        let properties = DocumentProperties {
            title,
            author,
            creator: format!("Jelly Reader ({} engine)", engine.label()),
            pdf_version: format!("{:?}", doc.version()),
            page_size,
            file_size_label,
            page_count,
        };

        Ok(Self {
            doc,
            page_count,
            outline,
            properties,
        })
    }

    pub fn render_page(
        &self,
        page_index_0: usize,
        target_width: i32,
        rotation_deg: i32,
        invert_colors: bool,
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

        let width = bitmap.width() as u32;
        let height = bitmap.height() as u32;
        let mut rgba = bitmap.as_rgba_bytes();

        if invert_colors {
            for px in rgba.chunks_exact_mut(4) {
                px[0] = 255 - px[0];
                px[1] = 255 - px[1];
                px[2] = 255 - px[2];
            }
        }

        let norm_rot = ((rotation_deg % 360) + 360) % 360;
        let (final_w, final_h, final_rgba) = match norm_rot {
            90 => rotate_90_cw(width, height, &rgba),
            180 => rotate_180(width, height, &rgba),
            270 => rotate_270_cw(width, height, &rgba),
            _ => (width, height, rgba),
        };

        Ok(RenderedPage {
            width: final_w,
            height: final_h,
            rgba: final_rgba,
        })
    }

    pub fn search(&self, query: &str, match_case: bool, max_hits: usize) -> Vec<SearchHit> {
        let trimmed = query.trim();
        if trimmed.is_empty() {
            return vec![];
        }
        let needle = if match_case {
            trimmed.to_string()
        } else {
            trimmed.to_lowercase()
        };
        if needle.is_empty() {
            return vec![];
        }

        let mut hits = Vec::new();
        for idx in 0..self.page_count {
            if hits.len() >= max_hits {
                break;
            }
            let Ok(page) = self.doc.pages().get(idx as u16) else {
                continue;
            };
            let Ok(text_obj) = page.text() else {
                continue;
            };
            let full_text = text_obj.all();
            let hay = if match_case {
                full_text.clone()
            } else {
                full_text.to_lowercase()
            };

            let mut offset = 0usize;
            while offset < hay.len() && hits.len() < max_hits {
                let Some(rel_pos) = hay[offset..].find(&needle) else {
                    break;
                };
                let match_pos = offset + rel_pos;
                // Map safely into full_text for snippet (lengths can differ slightly on rare Unicode case folds)
                let snippet_source = if hay.len() == full_text.len() {
                    &full_text
                } else {
                    &hay
                };
                let snippet = build_snippet(snippet_source, match_pos, needle.len());
                hits.push(SearchHit {
                    page: idx + 1,
                    snippet,
                });

                let mut next = match_pos + needle.len().max(1);
                while next < hay.len() && !hay.is_char_boundary(next) {
                    next += 1;
                }
                offset = next;
            }
        }
        hits
    }
}

fn build_snippet(text: &str, byte_pos: usize, match_len: usize) -> String {
    let start_approx = byte_pos.saturating_sub(28);
    let end_approx = (byte_pos + match_len + 42).min(text.len());

    let mut start = start_approx;
    while start > 0 && !text.is_char_boundary(start) {
        start -= 1;
    }
    let mut end = end_approx;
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
