import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

import { usePreferences, type MushafPaperMode } from "./preferences";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#f8f6f1",
    foreground: "#1c241c",
    card: "#ffffff",
    cardForeground: "#1c241c",
    primary: "#3f6a46",
    primaryForeground: "#f8faf7",
    secondary: "#edeae1",
    secondaryForeground: "#1c241c",
    muted: "#edeae1",
    mutedForeground: "#5f6c5d",
    destructive: "#c83830",
    destructiveForeground: "#fff7f6",
    border: "#dbd6ca",
    input: "#edeae1",
  },
  dark: {
    background: "#141f14",
    foreground: "#f1ede4",
    card: "#1c2a1c",
    cardForeground: "#f1ede4",
    primary: "#7fa57a",
    primaryForeground: "#0f170f",
    secondary: "#243424",
    secondaryForeground: "#f1ede4",
    muted: "#243424",
    mutedForeground: "#a9b3a3",
    destructive: "#ff6b5e",
    destructiveForeground: "#1a0a08",
    border: "#2c3b2c",
    input: "#243424",
  },
} as const;

export type MushafPaperTokens = {
  paper: string;
  chrome: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  accentSoft: string;
  badgeBg: string;
};

/** Paper-scoped tokens keep Mushaf reader controls legible regardless of global app theme. */
export const mushafPaperPalette: Record<MushafPaperMode, MushafPaperTokens> = {
  white: {
    paper: "#ffffff",
    chrome: "#f7f6f2",
    ink: "#1a1a1a",
    muted: "#646058",
    border: "#e3dfd5",
    accent: "#2d6a4f",
    accentSoft: "#e6f2ec",
    badgeBg: "#f0eee8",
  },
  sepia: {
    paper: "#f4ecd8",
    chrome: "#ece2c9",
    ink: "#2c2416",
    muted: "#6b5d47",
    border: "#d8ccb0",
    accent: "#3d6b47",
    accentSoft: "#e0e7d6",
    badgeBg: "#e6dac0",
  },
  dark: {
    paper: "#121812",
    chrome: "#1a231a",
    ink: "#e8e4da",
    muted: "#9aa494",
    border: "#2c392c",
    accent: "#86b380",
    accentSoft: "#223322",
    badgeBg: "#1e291e",
  },
};

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

export function useAppColorScheme(): ColorScheme {
  const { colorMode } = usePreferences();
  const system = useColorScheme().colorScheme;
  if (colorMode === "light") return "light";
  if (colorMode === "dark") return "dark";
  return system === "light" ? "light" : "dark";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

export function useMushafPaperColors(override?: MushafPaperMode): MushafPaperTokens {
  const { mushafPaper } = usePreferences();
  return mushafPaperPalette[override ?? mushafPaper];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
