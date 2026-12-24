// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface GetAccountOutput {
  username: string | null;
  level: number;
  xp: number;
  suspended: boolean;
}
/** The signed-in person's name and progress, as the website shows them. */
export function getAccount(): Promise<GetAccountOutput> {
  return api.get<GetAccountOutput>(`/api/public/account`);
}

export interface GetLinksOutput {
  signUpUrl: string;
}
/** Website pages the phone app opens in the browser. */
export function getLinks(): Promise<GetLinksOutput> {
  return api.get<GetLinksOutput>(`/api/public/links`);
}

export interface UpdateSavedVersesInput {
  /**
   * @maxItems 1000
   */
  add: {
    surah: number;
    ayah: number;
  }[];
  /**
   * @maxItems 1000
   */
  remove: {
    surah: number;
    ayah: number;
  }[];
}
export interface UpdateSavedVersesOutput {
  saved: {
    surah: number;
    ayah: number;
  }[];
}
/** Applies verses saved or removed on the phone and returns the account's full saved list. */
export function updateSavedVerses(input: UpdateSavedVersesInput): Promise<UpdateSavedVersesOutput> {
  return api.post<UpdateSavedVersesOutput>(`/api/public/saved-verses`, input);
}
