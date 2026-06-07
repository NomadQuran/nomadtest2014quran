/**
 * Structured in-app ayah share protocol.
 *
 * Render shared ayahs live instead of as a captured PNG so Tajweed dark/light
 * mode and transliteration always follow the viewer's current Quran settings.
 */
export const AYAH_MESSAGE_PREFIX = '__nomad_ayah::v1::';

export interface SharedAyahPayload {
  surahNumber: number;
  ayahNumber: number;
}

function encodeBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function decodeBase64(input: string): string {
  const binary = atob(input);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeAyahMessage(payload: SharedAyahPayload): string {
  return `${AYAH_MESSAGE_PREFIX}${encodeBase64(JSON.stringify(payload))}`;
}

export function isAyahMessage(content: string): boolean {
  return typeof content === 'string' && content.startsWith(AYAH_MESSAGE_PREFIX);
}

export function decodeAyahMessage(content: string): SharedAyahPayload | null {
  if (!isAyahMessage(content)) return null;
  try {
    const raw = JSON.parse(decodeBase64(content.slice(AYAH_MESSAGE_PREFIX.length).trim()));
    const surahNumber = Number(raw?.surahNumber);
    const ayahNumber = Number(raw?.ayahNumber);
    if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) return null;
    if (!Number.isInteger(ayahNumber) || ayahNumber < 1) return null;
    return { surahNumber, ayahNumber };
  } catch {
    return null;
  }
}