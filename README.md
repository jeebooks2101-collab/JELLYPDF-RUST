# Jelly Reader v1.4.0

Native multi-engine PDF reader built in **Rust** and **Slint** for **Windows 11**, featuring **PDFium** as the default compiled backend alongside optional **ZPDF** (pure Rust, `--features engine-zpdf`) and **MuPDF** (C library, `--features engine-mupdf`, **AGPL-3.0**) backends, on-page search word highlighting (`Ctrl + F`), Jelly PDF logo engine-switch loading bar, LRU page/thumbnail caching, Light & Dark themes, Blue Light Filter, and multi-tab PDF switching.

## Repository Structure
All application code lives under **`rust-jelly-reader/`** (over **98% Rust & Slint**):
- `rust-jelly-reader/Cargo.toml` & `build.rs` — Build config with embedded Windows 11 app icon (`assets/jelly_reader.ico`) and optional `engine-zpdf` / `engine-mupdf` features
- `rust-jelly-reader/src/` — `main.rs`, `models.rs`, `engine.rs` (`PdfBackend` trait: PDFium default + optional ZPDF & MuPDF), `cache.rs` (raw RGBA8 LRU cache for instant highlighting, rotation, and night invert)
- `rust-jelly-reader/ui/` — Complete Slint UI (`app.slint`, `toolbar.slint`, `sidebar.slint`, `canvas.slint`, `engine_loading_overlay.slint`, `tab_switcher_menu.slint`, `blue_light_popover.slint`, `view_menu.slint`, `settings_modal.slint`, `shortcuts_modal.slint`, `properties_modal.slint`, `theme.slint`)
- `rust-jelly-reader/assets/` — App icon (`jelly_reader.ico`, `jelly_reader_logo.png`), Home/Loading logo (`jelly_reader_home.png`), and `.pdf` file association icon (`jelly_reader_pdf.ico`, `jelly_reader_pdf.png`)
- `rust-jelly-reader/installer/jelly-reader.iss` — Inno Setup Windows 11 x64 installer with custom `.pdf` file icon & Default Apps registration
- `.github/workflows/windows-build.yml` — GitHub Actions workflow with MSVC setup (`ilammy/msvc-dev-cmd`) and optional `enable_zpdf` / `enable_mupdf` manual dispatch toggles

## Build Windows 11 `.exe` & Installer
1. Push to `main` (or run **Actions → Build Windows 11 EXE & Installer → Run workflow**, optionally toggling `enable_zpdf` or `enable_mupdf`).
2. Download artifacts:
   - **`JellyReader-Portable-Windows11-x64`** (`jelly-reader.exe`)
   - **`JellyReader-Installer-Windows11-x64`** (`JellyReader-Setup-x64.exe`)

> **Licensing note:** The default build uses **PDFium** (Apache/BSD). Enabling `--features engine-mupdf` links **MuPDF**, which is **AGPL-3.0** licensed and requires MSVC compilation on the first CI run.
