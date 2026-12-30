# Jelly Reader v1.4.0 (Rust & Slint)

Native multi-engine PDF reader built purely in **Rust** and **Slint** with **PDFium** compiled by default and optional **ZPDF** (pure Rust) and **MuPDF** (C library, **AGPL-3.0**) backends via the shared `PdfBackend` trait, on-page search highlighting, Jelly PDF engine-switch loading screen, LRU raw-page caching, Blue Light Filter, multi-tab switcher, and Light/Dark themes.

## Features
- **Selectable Rendering Engines** (`Settings → Rendering Engine`): **ZPDF** (optional pure Rust), **MuPDF** (optional C library, AGPL-3.0), **PDFium** (default compiled backend; fallback when optional features are not enabled) with a Jelly PDF logo loading bar overlay during engine switches
- **On-Page Search Highlighting (`Ctrl + F`)**: Highlights every match in warm yellow (multiply blend so black text stays crisp) and the active match in vivid orange with 1-by-1 stepping
- **LRU Smooth-Scroll Cache**: Caches raw unhighlighted RGBA8 pages so search highlights, active match jumping, night invert, and rotation apply in `<2ms` with **Ultra-Low**, **Balanced**, and **Sharp** memory profiles
- **Complete Slint UI**:
  - Top toolbar with Search, Jelly Reader logo, Outline toggle, Sidebar toggle, Open PDF, centered multi-tab switcher dropdown, editable page counter, Light/Dark toggle (`Ctrl+D`), amber Blue Light Filter button, vertical overflow menu (`⋮`), and Settings gear
  - Left sidebar with active rounded thumbnail framing, search hit cards, outline, bookmarks, and bottom 5-icon bar
  - Continuous & 1/2/3/4-page side-by-side canvas with instant GPU zoom + debounced crisp re-render and fixed-width page number badges
  - Blue Light Filter popover, Settings modal (Light/Dark + Classic/Ember/Indigo/Emerald), Document Properties modal, and Keyboard Shortcuts modal

## Build Windows 11 `.exe` & Windows Installer on GitHub Actions
This project is pre-configured for automated **Windows 11 (`x86_64-pc-windows-msvc`)** builds on GitHub Actions (including `ilammy/msvc-dev-cmd@v1` for optional MuPDF builds):

1. Push this repository to GitHub.
2. Open the **Actions** tab → select **Build Windows 11 EXE & Installer** (runs automatically on push to `main`/`master` using the verified **PDFium** default build, or manually via **Run workflow** with optional `enable_zpdf` / `enable_mupdf` checkboxes).
3. Download either artifact when the job finishes:
   - **`JellyReader-Portable-Windows11-x64`** → standalone `jelly-reader.exe` with the embedded purple Jelly Reader icon
   - **`JellyReader-Installer-Windows11-x64`** → Inno Setup installer `JellyReader-Setup-x64.exe` (Start Menu shortcut, optional Desktop shortcut & `.pdf` file association)
4. Push a version tag (e.g. `git tag v1.4.0 && git push --tags`) to automatically publish both files to **GitHub Releases**.

## Local Build (Windows 11 / Linux / macOS)
```bash
# Default build (verified PDFium backend)
cargo build --release

# Optional engine feature flags
cargo build --release --features engine-zpdf
cargo build --release --features engine-mupdf   # AGPL-3.0; slower first C build
```

To build the Windows 11 installer locally after compiling the release EXE, install [Inno Setup 6](https://jrsoftware.org/isinfo.php) and run:
```powershell
& "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" installer\jelly-reader.iss
```
