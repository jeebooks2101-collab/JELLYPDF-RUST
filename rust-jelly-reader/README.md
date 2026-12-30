# Jelly Reader (Rust & Slint)

Native multi-engine PDF reader built purely in **Rust** and **Slint** with **ZPDF** enabled by default (plus optional **MuPDF** and **PDFium** engine backends), LRU page/thumbnail caching, Blue Light Filter, multi-tab switcher, and Light/Dark themes matching the reference UI.

## Features
- **Selectable Rendering Engines** (`Settings → Rendering Engine`): **ZPDF** (default), **MuPDF**, **PDFium**
- **LRU Smooth-Scroll Cache**: configurable **Ultra-Low**, **Balanced**, and **Sharp** memory profiles with automatic off-screen eviction and inactive-tab unloading
- **Screenshot-Matched Slint UI**:
  - Top toolbar with Search, Jelly Reader logo, Outline toggle, Sidebar toggle, Open PDF, centered multi-tab switcher dropdown, editable page counter (`[1] of 4`), Light/Dark toggle (`Ctrl+D`), amber Blue Light Filter button, vertical overflow menu (`⋮`), and Settings gear
  - Left sidebar with active rounded thumbnail framing, blue active page number, and bottom 5-icon bar (Thumbnails, Outline, Comments, Bookmarks, Attachments)
  - Continuous & Dual-Page canvas with vertically stacked circular dark zoom controls (`Fit`, `+`, `−`)
  - Blue Light Filter popover (`Off`, `Soft`, `Reading`, `Amber`, `Night`, Warmth/Brightness sliders, `Tint entire window` checkbox, Reset)
  - Settings modal with Light/Dark segmented switch, 2×2 Color Themes (`Classic`, `Ember`, `Indigo`, `Emerald`), Rendering Engine selector, Memory & Performance, and Reading Preferences
  - Keyboard Shortcuts reference modal

## Build Windows 11 `.exe` & Windows Installer on GitHub Actions
This project is pre-configured for automated **Windows 11 (`x86_64-pc-windows-msvc`)** builds on GitHub Actions:

1. Push this repository (or the unzipped `rust-jelly-reader/` folder as its own repo) to GitHub.
2. Open the **Actions** tab → select **Build Windows 11 EXE & Installer** (runs automatically on push to `main`/`master` or manually via **Run workflow**).
3. Download either artifact when the job finishes:
   - **`JellyReader-Portable-Windows11-x64`** → standalone `jelly-reader.exe` with the embedded purple Jelly Reader icon
   - **`JellyReader-Installer-Windows11-x64`** → Inno Setup installer `JellyReader-Setup-x64.exe` (Start Menu shortcut, optional Desktop shortcut & `.pdf` file association)
4. Push a version tag (e.g. `git tag v1.3.0 && git push --tags`) to automatically publish both files to **GitHub Releases**.

## Local Build (Windows 11 / Linux / macOS)
```bash
# Default build with ZPDF engine
cargo build --release

# Optional engine feature flags
cargo build --release --features engine-mupdf
cargo build --release --features engine-pdfium
```

To build the Windows 11 installer locally after compiling the release EXE, install [Inno Setup 6](https://jrsoftware.org/isinfo.php) and run:
```powershell
& "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" installer\jelly-reader.iss
```
