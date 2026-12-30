# Jelly Reader v1.2.0

Native multi-engine PDF reader built in **Rust** and **Slint** for **Windows 11**, featuring **ZPDF** as the default rendering engine (alongside **MuPDF** and **PDFium**), LRU page/thumbnail caching, Light & Dark themes, Blue Light Filter, and multi-tab PDF switching.

## Repository Structure
All application code lives under **`rust-jelly-reader/`** (over **95%+ Rust & Slint**):
- `rust-jelly-reader/Cargo.toml` & `build.rs` — Build config with embedded Windows 11 app icon (`assets/jelly_reader.ico`)
- `rust-jelly-reader/src/` — `main.rs`, `models.rs`, `engine.rs` (ZPDF default / MuPDF / PDFium), `cache.rs` (LRU cache)
- `rust-jelly-reader/ui/` — Complete Slint UI (`app.slint`, `toolbar.slint`, `sidebar.slint`, `canvas.slint`, `tab_switcher_menu.slint`, `blue_light_popover.slint`, `view_menu.slint`, `settings_modal.slint`, `shortcuts_modal.slint`, `theme.slint`)
- `rust-jelly-reader/assets/` — App icon (`jelly_reader.ico`, `jelly_reader_logo.png`) and `.pdf` file association icon (`jelly_reader_pdf.ico`, `jelly_reader_pdf.png`)
- `rust-jelly-reader/installer/jelly-reader.iss` — Inno Setup Windows 11 x64 installer with custom `.pdf` file icon & Default Apps registration
- `.github/workflows/windows-build.yml` — GitHub Actions workflow building `jelly-reader.exe` and `JellyReader-Setup-x64.exe`

## Build Windows 11 `.exe` & Installer
1. Push to `main` (or run **Actions → Build Windows 11 EXE & Installer → Run workflow**).
2. Download artifacts:
   - **`JellyReader-Portable-Windows11-x64`** (`jelly-reader.exe`)
   - **`JellyReader-Installer-Windows11-x64`** (`JellyReader-Setup-x64.exe`)
