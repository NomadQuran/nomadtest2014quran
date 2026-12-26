import { api, isBackendAvailable } from "./lovable-api";
import type { AppColorMode } from "./preferences";

export type RemoteReadingPrefs = {
  themeMode: AppColorMode | null;
  showTranslation: boolean | null;
  showTransliteration: boolean | null;
  wordByWordMode: boolean | null;
  useTajweed: boolean | null;
  tajweedColorMode: string | null;
  translationEdition: string | null;
  reciterId: string | null;
  arabicFontSize: number | null;
};

export type RemoteReadingPrefsUpdate = {
  themeMode?: AppColorMode;
  showTranslation?: boolean;
  showTransliteration?: boolean;
  wordByWordMode?: boolean;
  useTajweed?: boolean;
  tajweedColorMode?: string;
  translationEdition?: string;
  reciterId?: string;
  arabicFontSize?: number;
};

export async function getReadingPrefs(): Promise<RemoteReadingPrefs | null> {
  if (!isBackendAvailable()) return null;
  return api.get<RemoteReadingPrefs>("/api/public/reading-prefs");
}

export async function updateReadingPrefs(input: RemoteReadingPrefsUpdate): Promise<RemoteReadingPrefs | null> {
  if (!isBackendAvailable()) return null;
  return api.post<RemoteReadingPrefs>("/api/public/reading-prefs", input);
}
