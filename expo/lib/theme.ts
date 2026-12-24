import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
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

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  // Nomad Quran has one look, its dark one, whatever the phone's appearance is set to.
  return "dark";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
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
