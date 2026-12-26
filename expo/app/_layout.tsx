// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "../global.css";
import Constants from "expo-constants";
import { useFonts } from "expo-font";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colorScheme } from "nativewind";
import { useEffect, useLayoutEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LovableApiGate } from "../components/lovable-api-gate";
import { LovablePreviewErrorReporter } from "../components/lovable-preview-error-reporter";
import { isEmbeddedWeb, LovablePreviewSafeArea } from "../components/lovable-preview-safe-area";
import { LovablePreviewTextSelection } from "../components/lovable-preview-text-selection";
import { LovableSimulatorGuard } from "../components/lovable-simulator-guard";
import { platformStackOptions } from "../components/native/stackOptions";
import { OSBridge } from "../components/os/OSBridge";
import { ExpandHost } from "../components/ui/ExpandCard";
import { startAccount } from "../lib/account";
import { ReduceMotionSync, useEntranceReady } from "../lib/motion";
import { usePreferences } from "../lib/preferences";
import { QURAN_FONT } from "../lib/quran";
import { navigationThemes, palette, useAppColorScheme } from "../lib/theme";
import { ToastHost } from "../components/ui/Toast";

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: { classList: { toggle(token: string, force?: boolean): void } };
};

const userInterfaceStyle = Constants.expoConfig?.userInterfaceStyle ?? "light";

// A screen opened directly by a reload gets the home screen under it, so back works.
// Resolved from existing routes: an anchor naming a missing route throws on launch.
const homeRoutes =
  __DEV__ && isEmbeddedWeb
    ? require.context("./", true, /^\.\/(?:(?:\([^/]+\)\/)?index|\([^/]+\)\/_layout)\.[jt]sx?$/)
    : null;

/** Returns the route name of the app's home screen, or undefined when there is no single one. */
function findHomeRoute(routeFiles: string[]): string | undefined {
  const groups = routeFiles
    .filter((file) => /\/index\.[jt]sx?$/.test(file))
    .map((file) => /^\.\/(\([^/]+\))\//.exec(file)?.[1]);
  if (groups.includes(undefined)) return "index";
  if (groups.length !== 1) return undefined;
  // A group without its own _layout names its home route "(group)/index".
  const group = groups[0];
  // Expo Router splits an array group such as "(home,search)" into routes named per member.
  if (group?.includes(",")) return undefined;
  return routeFiles.some((file) => file.startsWith(`./${group}/_layout.`)) ? group : `${group}/index`;
}

export const unstable_settings = {
  get anchor() {
    return homeRoutes ? findHomeRoute(homeRoutes.keys()) : undefined;
  },
};

export default function RootLayout() {
  const { colorMode } = usePreferences();
  const scheme = useAppColorScheme();
  const colors = palette[scheme];
  const entranceReady = useEntranceReady();
  // The mushaf lettering ships inside the app; verses are never drawn in another face.
  const [fontsLoaded, fontError] = useFonts({ [QURAN_FONT]: require("../assets/fonts/KFGQPC-HAFS.otf") });

  // Follows the sign-in session and keeps saved verses in step with the account.
  useEffect(startAccount, []);

  useLayoutEffect(() => {
    const mode = colorMode === "system" ? (userInterfaceStyle === "automatic" ? "system" : userInterfaceStyle) : colorMode;
    try {
      colorScheme.set(mode);
    } catch {
      // Ignore if NativeWind store isn't ready yet.
    }
  }, [colorMode]);

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== "web") return;
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  if (!entranceReady || (!fontsLoaded && !fontError)) return null;

  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LovablePreviewErrorReporter>
          <LovablePreviewSafeArea>
            <LovableSimulatorGuard>
              <ThemeProvider value={navigationThemes[scheme]}>
                <LovablePreviewTextSelection />
                <ReduceMotionSync />
                <OSBridge />
                <StatusBar style={scheme === "dark" ? "light" : "dark"} />
                <LovableApiGate>
                <ExpandHost>
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      ...platformStackOptions,
                    }}
                  >
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen
                      name="surah/[id]"
                      options={{
                        headerShown: true,
                        title: "",
                        headerBackTitle: "Quran",
                        headerShadowVisible: false,
                        headerTintColor: colors.primary,
                        headerTitleStyle: { color: colors.foreground },
                        headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
                        contentStyle: { backgroundColor: colors.background },
                      }}
                    />
                    <Stack.Screen
                      name="reciter"
                      options={{
                        headerShown: true,
                        presentation: "modal",
                        title: "Reciter",
                        headerShadowVisible: false,
                        headerTintColor: colors.primary,
                        headerTitleStyle: { color: colors.foreground },
                        headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
                        contentStyle: { backgroundColor: colors.background },
                      }}
                    />
                    <Stack.Screen
                      name="plan/[surah]/index"
                      options={{
                        headerShown: true,
                        title: "Lesson Plan",
                        headerBackTitle: "Plans",
                        headerShadowVisible: false,
                        headerTintColor: colors.primary,
                        headerTitleStyle: { color: colors.foreground },
                        headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
                        contentStyle: { backgroundColor: colors.background },
                      }}
                    />
                    <Stack.Screen
                      name="plan/[surah]/day/[day]"
                      options={{
                        headerShown: true,
                        title: "Memorize",
                        headerBackTitle: "Plan",
                        headerShadowVisible: false,
                        headerTintColor: colors.primary,
                        headerTitleStyle: { color: colors.foreground },
                        headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
                        contentStyle: { backgroundColor: colors.background },
                      }}
                    />
                  </Stack>
                </ExpandHost>
                </LovableApiGate>
                <ToastHost />
              </ThemeProvider>
            </LovableSimulatorGuard>
          </LovablePreviewSafeArea>
        </LovablePreviewErrorReporter>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
