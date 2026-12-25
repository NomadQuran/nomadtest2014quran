/**
 * Centralized public Cloudflare R2 URLs for Mushaf and Qa'idah static assets.
 *
 * All 164 assets live under immutable versioned prefixes in the R2 bucket:
 *   - mushaf/digitalkhatt/v1/ (122 page bundles, sura_names.woff2, tajweed_glyphs.json)
 *   - qaida/pages/v1/         (39 Qa'idah scans, qaida-noorania-markaz-al-furqan.pdf)
 */
import type { DigitalKhattEdition } from './mushafCatalog';

export const R2_PUBLIC_BASE = 'https://pub-8cc401943ebb49b7a5754805ddbf29ac.r2.dev';
export const MUSHAF_DIGITALKHATT_BASE = `${R2_PUBLIC_BASE}/mushaf/digitalkhatt/v1`;
export const QAIDA_PAGES_BASE = `${R2_PUBLIC_BASE}/qaida/pages/v1`;

const EDITION_PREFIX: Record<DigitalKhattEdition, string> = {
  madani_1421: 'new-madina',
  madani_1405: 'old-madina',
};

export function digitalKhattBundleUrl(edition: DigitalKhattEdition, startPage: number): string {
  return `${MUSHAF_DIGITALKHATT_BASE}/${EDITION_PREFIX[edition]}-${String(startPage).padStart(3, '0')}.json.gz`;
}

export const SURA_NAMES_FONT_URL = `${MUSHAF_DIGITALKHATT_BASE}/sura_names.woff2`;
export const TAJWEED_GLYPHS_URL = `${MUSHAF_DIGITALKHATT_BASE}/tajweed_glyphs.json`;

export function qaidaPageAssetUrl(page: number): string {
  return `${QAIDA_PAGES_BASE}/qaida-${String(page).padStart(2, '0')}.webp`;
}

export const QAIDA_PDF_URL = `${QAIDA_PAGES_BASE}/qaida-noorania-markaz-al-furqan.pdf`;
