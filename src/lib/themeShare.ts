/**
 * Theme-sharing protocol used inside chat messages.
 *
 * A "shared theme" is delivered as a regular row in the `messages` table whose
 * `content` follows this shape:
 *
 *     __nomad_theme::v1::<base64-encoded JSON>
 *
 * The JSON body is `{ theme, learn, fromUsername? }` — the same bundle the
 * Export/Import dialog produces, plus an optional sender username so the
 * recipient can name the auto-saved preset (e.g. "From @ahmed").
 *
 * Why a prefix in `content` instead of a new column?
 *  - Zero schema changes, RLS already restricts messages to participants.
 *  - Chat history naturally preserves received themes.
 *  - Plain clients (or older app versions) just see a long opaque string and
 *    can ignore it; the new chat renderer detects the prefix and shows a
 *    rich preview card instead of raw text.
 */
import type { LearnTheme } from './learnTheme';
import { parseLearnThemeFromJson } from './learnTheme';

/** Mirrors `CustomTheme` in ExtendedThemeSelector — keep loose to avoid a circular import. */
export type SharedMainTheme = Record<string, string>;

export interface SharedThemeBundle {
  theme: SharedMainTheme;
  learn: LearnTheme;
  fromUsername?: string;
}

export const THEME_MESSAGE_PREFIX = '__nomad_theme::v1::';

/** Base64-encode a UTF-8 string safely (handles non-Latin chars). */
function encodeBase64(input: string): string {
  if (typeof window === 'undefined') {
    // Node fallback (tests / SSR)
    return Buffer.from(input, 'utf-8').toString('base64');
  }
  // btoa only accepts Latin-1; round-trip via TextEncoder for safety.
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function decodeBase64(input: string): string {
  if (typeof window === 'undefined') {
    return Buffer.from(input, 'base64').toString('utf-8');
  }
  const binary = atob(input);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** Build the `messages.content` string for a shared theme. */
export function encodeThemeMessage(bundle: SharedThemeBundle): string {
  const json = JSON.stringify(bundle);
  return `${THEME_MESSAGE_PREFIX}${encodeBase64(json)}`;
}

/** True if the given message content looks like a shared theme payload. */
export function isThemeMessage(content: string): boolean {
  return typeof content === 'string' && content.startsWith(THEME_MESSAGE_PREFIX);
}

/** Light HSL-string check used to validate main-theme fields. */
function isHslString(v: unknown): v is string {
  return typeof v === 'string' && /^\s*-?\d+(\.\d+)?\s+\d+(\.\d+)?%\s+\d+(\.\d+)?%\s*$/.test(v);
}

/**
 * Decode and validate a shared-theme message body. Returns null if the payload
 * is malformed or doesn't contain at least one usable theme half.
 */
export function decodeThemeMessage(content: string): SharedThemeBundle | null {
  if (!isThemeMessage(content)) return null;
  const body = content.slice(THEME_MESSAGE_PREFIX.length).trim();
  if (!body) return null;
  let raw: unknown;
  try {
    const json = decodeBase64(body);
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Partial<SharedThemeBundle> & Record<string, unknown>;

  // Validate main theme: keep only HSL-shaped string values.
  const theme: SharedMainTheme = {};
  if (v.theme && typeof v.theme === 'object') {
    Object.entries(v.theme as Record<string, unknown>).forEach(([k, val]) => {
      if (isHslString(val)) theme[k] = val;
    });
  }
  const hasMain = Object.keys(theme).length > 0;
  const learn = parseLearnThemeFromJson(v.learn);

  if (!hasMain && !learn) return null;

  const fromUsername =
    typeof v.fromUsername === 'string' && v.fromUsername.trim().length > 0
      ? v.fromUsername.trim().slice(0, 32)
      : undefined;

  return {
    theme,
    learn: learn ?? ({} as LearnTheme),
    fromUsername,
  };
}
