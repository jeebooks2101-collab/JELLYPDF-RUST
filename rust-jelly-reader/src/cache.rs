use crate::engine::RenderedPage;
use crate::models::{EngineKind, MemoryProfile};
use lru::LruCache;
use std::num::NonZeroUsize;
use std::sync::Arc;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct PageCacheKey {
    pub tab_id: u64,
    pub page_index: usize,
    pub zoom_bucket: u16,
    pub rotation_deg: i32,
    pub invert_colors: bool,
    pub engine: EngineKind,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct ThumbCacheKey {
    pub tab_id: u64,
    pub page_index: usize,
}

/// Memory-budgeted LRU cache for ultra-smooth scrolling across multiple tabs.
pub struct PageCache {
    profile: MemoryProfile,
    pages: LruCache<PageCacheKey, Arc<RenderedPage>>,
    thumbnails: LruCache<ThumbCacheKey, Arc<RenderedPage>>,
    current_bytes: usize,
}

impl PageCache {
    pub fn new(profile: MemoryProfile) -> Self {
        let page_cap = NonZeroUsize::new(profile.max_cached_pages()).unwrap();
        let thumb_cap = NonZeroUsize::new(profile.max_cached_thumbnails()).unwrap();
        Self {
            profile,
            pages: LruCache::new(page_cap),
            thumbnails: LruCache::new(thumb_cap),
            current_bytes: 0,
        }
    }

    pub fn set_profile(&mut self, profile: MemoryProfile) {
        self.profile = profile;
        self.pages
            .resize(NonZeroUsize::new(profile.max_cached_pages()).unwrap());
        self.thumbnails
            .resize(NonZeroUsize::new(profile.max_cached_thumbnails()).unwrap());
        self.enforce_byte_budget();
    }

    pub fn get_page(&mut self, key: &PageCacheKey) -> Option<Arc<RenderedPage>> {
        self.pages.get(key).cloned()
    }

    pub fn insert_page(&mut self, key: PageCacheKey, page: RenderedPage) -> Arc<RenderedPage> {
        let arc = Arc::new(page);
        self.current_bytes += arc.byte_len();
        if let Some((_, evicted)) = self.pages.push(key, Arc::clone(&arc)) {
            self.current_bytes = self.current_bytes.saturating_sub(evicted.byte_len());
        }
        self.enforce_byte_budget();
        arc
    }

    pub fn get_thumb(&mut self, key: &ThumbCacheKey) -> Option<Arc<RenderedPage>> {
        self.thumbnails.get(key).cloned()
    }

    pub fn insert_thumb(&mut self, key: ThumbCacheKey, thumb: RenderedPage) -> Arc<RenderedPage> {
        let arc = Arc::new(thumb);
        self.current_bytes += arc.byte_len();
        if let Some((_, evicted)) = self.thumbnails.push(key, Arc::clone(&arc)) {
            self.current_bytes = self.current_bytes.saturating_sub(evicted.byte_len());
        }
        self.enforce_byte_budget();
        arc
    }

    /// Automatically unload pages outside the visible viewport ± prefetch margin.
    pub fn evict_offscreen(&mut self, active_tab: u64, visible_start: usize, visible_end: usize) {
        let margin = 2usize;
        let min_page = visible_start.saturating_sub(margin);
        let max_page = visible_end + margin;

        let to_remove: Vec<PageCacheKey> = self
            .pages
            .iter()
            .filter_map(|(k, _)| {
                if k.tab_id == active_tab && (k.page_index < min_page || k.page_index > max_page) {
                    Some(*k)
                } else {
                    None
                }
            })
            .collect();

        for key in to_remove {
            if let Some(evicted) = self.pages.pop(&key) {
                self.current_bytes = self.current_bytes.saturating_sub(evicted.byte_len());
            }
        }
    }

    /// Automatically unload cached bitmaps belonging to inactive tabs.
    pub fn evict_inactive_tabs(&mut self, active_tab: u64) {
        let pages_drop: Vec<PageCacheKey> = self
            .pages
            .iter()
            .filter_map(|(k, _)| (k.tab_id != active_tab).then_some(*k))
            .collect();
        for key in pages_drop {
            if let Some(evicted) = self.pages.pop(&key) {
                self.current_bytes = self.current_bytes.saturating_sub(evicted.byte_len());
            }
        }

        let thumbs_drop: Vec<ThumbCacheKey> = self
            .thumbnails
            .iter()
            .filter_map(|(k, _)| (k.tab_id != active_tab).then_some(*k))
            .collect();
        for key in thumbs_drop {
            if let Some(evicted) = self.thumbnails.pop(&key) {
                self.current_bytes = self.current_bytes.saturating_sub(evicted.byte_len());
            }
        }
    }

    pub fn clear_engine_pages(&mut self, engine: EngineKind) {
        let to_remove: Vec<PageCacheKey> = self
            .pages
            .iter()
            .filter_map(|(k, _)| (k.engine == engine).then_some(*k))
            .collect();
        for key in to_remove {
            if let Some(evicted) = self.pages.pop(&key) {
                self.current_bytes = self.current_bytes.saturating_sub(evicted.byte_len());
            }
        }
    }

    fn enforce_byte_budget(&mut self) {
        let budget = self.profile.max_cache_bytes();
        while self.current_bytes > budget {
            if let Some((_, evicted)) = self.pages.pop_lru() {
                self.current_bytes = self.current_bytes.saturating_sub(evicted.byte_len());
            } else if let Some((_, evicted)) = self.thumbnails.pop_lru() {
                self.current_bytes = self.current_bytes.saturating_sub(evicted.byte_len());
            } else {
                break;
            }
        }
    }

    pub fn bytes_used(&self) -> usize {
        self.current_bytes
    }
}
