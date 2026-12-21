/** Mushaf edition lineup (Tarteel-style). Every edition renders as vector pages only — no scanned images. */
export type MushafType = 'madani_1421' | 'madani_1405' | 'madani_1441' | 'indopak_15';

/** Editions composed offline by the DigitalKhatt engine; they share the reader, banner and Tajweed classes. */
export type DigitalKhattEdition = 'madani_1421' | 'madani_1405';
export const isDigitalKhattEdition = (t: MushafType): t is DigitalKhattEdition => t === 'madani_1421' || t === 'madani_1405';

export interface MushafEdition {
  id: MushafType;
  title: string;
  description: string;
  lines: number;
  pages: number;
  /** Page images hosted and ready to read. */
  available: boolean;
}

export const MUSHAF_EDITIONS: MushafEdition[] = [
  { id: 'madani_1421', title: 'Madani Mushaf (1421)', description: 'This updated newer version features refined layout changes, including modified line breaks and ayah positions, to enhance readability.', lines: 15, pages: 604, available: true },
  { id: 'madani_1405', title: 'Madani Mushaf (1405)', description: 'The original layout, widely used in many parts of the world. This edition maintains the classic ayah placements.', lines: 15, pages: 604, available: true },
  { id: 'madani_1441', title: 'Madani Mushaf (1441)', description: 'The latest King Fahd edition, drawn as sharp vectors that stay crisp on any screen. Optional Tajweed colours.', lines: 15, pages: 604, available: true },
  { id: 'indopak_15', title: 'Indopak Mushaf (Naskh)', description: 'South Asian Naskh script, popular in Pakistan, India, Bangladesh and East Africa. Vector version coming soon.', lines: 15, pages: 610, available: false },
];

const TYPE_KEY = 'mushaf_type';
const TAJWEED_KEY = 'mushaf_show_tajweed';
export const MUSHAF_SETTINGS_EVENT = 'mushaf-settings-changed';

export function getMushafType(): MushafType {
  // Storage can be missing (tests) or blocked (private browsing); reading then falls back to 1421.
  let v: string | null = null;
  try { v = localStorage.getItem(TYPE_KEY); } catch { /* default edition */ }
  const ed = MUSHAF_EDITIONS.find((e) => e.id === v);
  return ed?.available ? ed.id : 'madani_1421';
}
export function setMushafType(t: MushafType) {
  localStorage.setItem(TYPE_KEY, t);
  window.dispatchEvent(new Event(MUSHAF_SETTINGS_EVENT));
}
export function getShowTajweed(): boolean {
  return localStorage.getItem(TAJWEED_KEY) !== 'false';
}
export function setShowTajweed(v: boolean) {
  localStorage.setItem(TAJWEED_KEY, String(v));
  window.dispatchEvent(new Event(MUSHAF_SETTINGS_EVENT));
}

export type MushafPaper = 'white' | 'sepia' | 'dark';
const PAPER_KEY = 'mushaf_paper';
export function getMushafPaper(): MushafPaper {
  const v = localStorage.getItem(PAPER_KEY);
  return v === 'sepia' || v === 'dark' ? v : 'white';
}
export function setMushafPaper(v: MushafPaper) {
  localStorage.setItem(PAPER_KEY, v);
  window.dispatchEvent(new Event(MUSHAF_SETTINGS_EVENT));
}

/** Page display: 'auto' opens two facing pages on wide screens and one page elsewhere. */
export type MushafSpreadMode = 'auto' | 'single' | 'double';
const SPREAD_KEY = 'mushaf_spread_mode';
export function getMushafSpreadMode(): MushafSpreadMode {
  const v = localStorage.getItem(SPREAD_KEY);
  return v === 'single' || v === 'double' ? v : 'auto';
}
export function setMushafSpreadMode(v: MushafSpreadMode) {
  localStorage.setItem(SPREAD_KEY, v);
  window.dispatchEvent(new Event(MUSHAF_SETTINGS_EVENT));
}
