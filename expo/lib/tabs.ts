import type { AndroidSymbol, SFSymbol } from "expo-symbols";

import { palette } from "./theme";

type Tab = {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
};

// One list for the phone tab bars and Quick view's bar, so they cannot drift apart.
export const tabs: Tab[] = [
  { name: "(quran)", title: "Quran", sf: { default: "book", selected: "book.fill" }, md: "menu_book", web: "menu_book" },
  { name: "saved", title: "Saved", sf: { default: "bookmark", selected: "bookmark.fill" }, md: "bookmark", web: "bookmark" },
  { name: "account", title: "Account", sf: { default: "person", selected: "person.fill" }, md: "person", web: "person" },
];

export const accent = palette.dark.primary;
export const accentTint = "#2f4a2d";
