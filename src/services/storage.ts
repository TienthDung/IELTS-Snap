import type { BandLevel, NavSide, ProgressMap, ThemeMode, WritingDraftsMap } from '../types';

export const STORAGE_KEYS = {
  THEME: 'lexicon_ielts_theme_v1',
  READING_PROGRESS: 'lexicon_ielts_progress_v1',
  SPEAKING_PROGRESS: 'lexicon_ielts_speaking_progress_v1',
  COLLOCATION_PROGRESS: 'lexicon_ielts_collocation_progress_v1',
  WRITING_DRAFTS: 'lexicon_ielts_writing_drafts_v1',
  NAV_SIDE: 'lexicon_ielts_nav_side_v1',
  BAND_LEVEL: 'ielts_snap_band_level_v1',
  VOICE_URI: 'ielts_snap_voice_uri_v1',
  VOICE_RATE: 'ielts_snap_voice_rate_v1',
} as const;

export function safeGetStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSetStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or privacy restrictions
  }
}

export function safeRemoveStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export function loadTheme(): ThemeMode {
  return safeGetStorage(STORAGE_KEYS.THEME) === 'dark' ? 'dark' : 'light';
}

export function saveTheme(theme: ThemeMode): void {
  safeSetStorage(STORAGE_KEYS.THEME, theme);
}

export function loadNavSide(): NavSide {
  return safeGetStorage(STORAGE_KEYS.NAV_SIDE) === 'left' ? 'left' : 'right';
}

export function saveNavSide(side: NavSide): void {
  safeSetStorage(STORAGE_KEYS.NAV_SIDE, side);
}

export function loadBandLevel(): BandLevel {
  return safeGetStorage(STORAGE_KEYS.BAND_LEVEL) === '5.5-6.0' ? '5.5-6.0' : '7.0-7.5';
}

export function saveBandLevel(band: BandLevel): void {
  safeSetStorage(STORAGE_KEYS.BAND_LEVEL, band);
}

export function loadReadingProgress(): ProgressMap {
  safeRemoveStorage('lexicon_ielts_items_v1');
  safeRemoveStorage('lexicon_ielts_source_meta_v1');
  try {
    const raw = safeGetStorage(STORAGE_KEYS.READING_PROGRESS);
    return raw ? (JSON.parse(raw) as ProgressMap) : {};
  } catch {
    return {};
  }
}

export function saveReadingProgress(progress: ProgressMap): void {
  safeSetStorage(STORAGE_KEYS.READING_PROGRESS, JSON.stringify(progress));
}

export function loadCollocationProgress(): ProgressMap {
  try {
    const raw = safeGetStorage(STORAGE_KEYS.COLLOCATION_PROGRESS);
    return raw ? (JSON.parse(raw) as ProgressMap) : {};
  } catch {
    return {};
  }
}

export function saveCollocationProgress(progress: ProgressMap): void {
  safeSetStorage(STORAGE_KEYS.COLLOCATION_PROGRESS, JSON.stringify(progress));
}

export function loadWritingDrafts(): WritingDraftsMap {
  try {
    const raw = safeGetStorage(STORAGE_KEYS.WRITING_DRAFTS);
    return raw ? (JSON.parse(raw) as WritingDraftsMap) : {};
  } catch {
    return {};
  }
}

export function saveWritingDrafts(drafts: WritingDraftsMap): void {
  safeSetStorage(STORAGE_KEYS.WRITING_DRAFTS, JSON.stringify(drafts));
}
