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
  { name: "mushaf", title: "Mushaf", sf: { default: "books.vertical", selected: "books.vertical.fill" }, md: "auto_stories", web: "auto_stories" },
  { name: "learn", title: "Learn", sf: { default: "graduationcap", selected: "graduationcap.fill" }, md: "school", web: "school" },
  { name: "friends", title: "Friends", sf: { default: "person.2", selected: "person.2.fill" }, md: "group", web: "group" },
  { name: "progress", title: "Progress", sf: { default: "chart.bar", selected: "chart.bar.fill" }, md: "bar_chart", web: "bar_chart" },
  { name: "account", title: "Account", sf: { default: "person", selected: "person.fill" }, md: "person", web: "person" },
];

export const accent = palette.dark.primary;
export const accentTint = "#2f4a2d";
