import cargoToml from '../rust-jelly-reader/Cargo.toml?raw';
import buildRs from '../rust-jelly-reader/build.rs?raw';
import readmeMd from '../rust-jelly-reader/README.md?raw';
import modelsRs from '../rust-jelly-reader/src/models.rs?raw';
import engineRs from '../rust-jelly-reader/src/engine.rs?raw';
import cacheRs from '../rust-jelly-reader/src/cache.rs?raw';
import mainRs from '../rust-jelly-reader/src/main.rs?raw';
import themeSlint from '../rust-jelly-reader/ui/theme.slint?raw';
import toolbarSlint from '../rust-jelly-reader/ui/toolbar.slint?raw';
import sidebarSlint from '../rust-jelly-reader/ui/sidebar.slint?raw';
import canvasSlint from '../rust-jelly-reader/ui/canvas.slint?raw';
import tabSwitcherSlint from '../rust-jelly-reader/ui/tab_switcher_menu.slint?raw';
import blueLightSlint from '../rust-jelly-reader/ui/blue_light_popover.slint?raw';
import viewMenuSlint from '../rust-jelly-reader/ui/view_menu.slint?raw';
import settingsModalSlint from '../rust-jelly-reader/ui/settings_modal.slint?raw';
import shortcutsModalSlint from '../rust-jelly-reader/ui/shortcuts_modal.slint?raw';
import appSlint from '../rust-jelly-reader/ui/app.slint?raw';
import installerIss from '../rust-jelly-reader/installer/jelly-reader.iss?raw';
import windowsWorkflowYml from '../rust-jelly-reader/.github/workflows/windows-build.yml?raw';

export interface SourceFileEntry {
  path: string;
  language: 'rust' | 'slint' | 'toml' | 'md' | 'yaml' | 'iss';
  content: string;
}

export const RUST_SLINT_FILES: SourceFileEntry[] = [
  { path: 'Cargo.toml', language: 'toml', content: cargoToml },
  { path: 'build.rs', language: 'rust', content: buildRs },
  { path: 'README.md', language: 'md', content: readmeMd },
  { path: '.github/workflows/windows-build.yml', language: 'yaml', content: windowsWorkflowYml },
  { path: 'installer/jelly-reader.iss', language: 'iss', content: installerIss },
  { path: 'src/main.rs', language: 'rust', content: mainRs },
  { path: 'src/models.rs', language: 'rust', content: modelsRs },
  { path: 'src/engine.rs', language: 'rust', content: engineRs },
  { path: 'src/cache.rs', language: 'rust', content: cacheRs },
  { path: 'ui/app.slint', language: 'slint', content: appSlint },
  { path: 'ui/theme.slint', language: 'slint', content: themeSlint },
  { path: 'ui/toolbar.slint', language: 'slint', content: toolbarSlint },
  { path: 'ui/sidebar.slint', language: 'slint', content: sidebarSlint },
  { path: 'ui/canvas.slint', language: 'slint', content: canvasSlint },
  { path: 'ui/tab_switcher_menu.slint', language: 'slint', content: tabSwitcherSlint },
  { path: 'ui/blue_light_popover.slint', language: 'slint', content: blueLightSlint },
  { path: 'ui/view_menu.slint', language: 'slint', content: viewMenuSlint },
  { path: 'ui/settings_modal.slint', language: 'slint', content: settingsModalSlint },
  { path: 'ui/shortcuts_modal.slint', language: 'slint', content: shortcutsModalSlint },
];

export const BINARY_ASSET_URLS = [
  { zipPath: 'assets/jelly_reader.ico', url: '/assets/jelly-reader/jelly_reader.ico' },
  { zipPath: 'assets/jelly_reader_logo.png', url: '/assets/jelly-reader/jelly_reader_logo.png' },
  { zipPath: 'assets/jelly_reader_pdf.ico', url: '/assets/jelly-reader/jelly_reader_pdf.ico' },
  { zipPath: 'assets/jelly_reader_pdf.png', url: '/assets/jelly-reader/jelly_reader_pdf.png' },
];
