/**
 * The browser-only app frame: providers, global chrome and the routed page.
 * Loaded lazily from src/routes/__root.tsx so the contexts' storage, audio and
 * theme code never evaluates on the server.
 */
import { Suspense, useEffect } from "react";
import { Outlet } from "@tanstack/react-router";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { HelmetProvider } from "react-helmet-async";
import { ThemeProvider } from "next-themes";
import { ProfileProvider } from "@/context/ProfileContext";
import { QuranProvider } from "@/context/QuranContext";
import { NooraniProvider } from "@/context/NooraniContext";
import NotificationChecker from "@/components/learn/NotificationChecker";
import ThemeInitializer from "@/components/ThemeInitializer";
import { ScrollToTop } from "@/components/ScrollToTop";
import { AudioProvider } from "@/context/AudioContext";
import MiniPlayer from "@/components/layout/MiniPlayer";
import TabSwipeNavigator from "@/components/TabSwipeNavigator";
import BackgroundLayer from "@/components/layout/BackgroundLayer";
import BackdropWarmer from "@/components/layout/BackdropWarmer";
import GlobalBottomNav from "@/components/layout/GlobalBottomNav";
import RootErrorBoundary from "@/components/RootErrorBoundary";
import QuranLabSampleCheck from "@/components/learn/QuranLabSampleCheck";
import { preloadKfgqpcData } from "@/lib/kfgqpcData";
// ported from main.tsx — eagerly apply persisted Surah + Learn theme variables before first paint
import "@/lib/surahTheme";
import "@/lib/learnStudioTheme";
import "@/lib/friendsStudioTheme";
import "@/lib/mainAppTheme";
import "@/lib/componentOpacity";

// ported from main.tsx — pre-load KFGQPC Arabic text dataset for faster first surah load
preloadKfgqpcData();

// ported from main.tsx — clean up legacy WBW data from localStorage (now stored in IndexedDB)
try {
  for (let i = 1; i <= 114; i++) {
    localStorage.removeItem(`offline_wbw_${i}`);
  }
} catch {
  /* storage unavailable */
}

const AppShell = () => {
  useEffect(() => {
    // Tells the startup watchdog in the page head that the app mounted.
    document.documentElement.dataset["nqMounted"] = "1";

    // ported from main.tsx — older builds registered a second worker at
    // /tajweed-sw.js; remove it on devices that still have it.
    navigator.serviceWorker
      ?.getRegistrations()
      .then((regs) => {
        regs.forEach((r) => {
          const scriptUrl =
            r.active?.scriptURL ||
            r.installing?.scriptURL ||
            r.waiting?.scriptURL ||
            "";
          if (scriptUrl.includes("tajweed-sw.js")) r.unregister();
        });
      })
      .catch(() => {});

    // ported from main.tsx — reconcile the audio download manifest once a
    // worker controls the page.
    navigator.serviceWorker?.ready
      .then(() => {
        import("@/lib/audioOfflineCache").then(
          ({ startAutoCacheReconciliation }) => {
            startAutoCacheReconciliation();
          },
        );
      })
      .catch(() => {});
  }, []);

  return (
    <RootErrorBoundary>
      <HelmetProvider>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          forcedTheme="dark"
          enableSystem={false}
        >
          <ProfileProvider>
            <QuranProvider>
              <NooraniProvider>
                <ThemeInitializer />
                <NotificationChecker />
                <TooltipProvider>
                  <Toaster />
                  <Sonner />
                  {/* Mounted above the routed page so route changes never touch it. */}
                  <BackgroundLayer />
                  <BackdropWarmer />
                  <AudioProvider>
                    <ScrollToTop />
                    <TabSwipeNavigator />
                    <MiniPlayer />
                    <GlobalBottomNav />

                    <Suspense
                      fallback={<div className="min-h-screen bg-transparent" />}
                    >
                      <Outlet />
                    </Suspense>
                    {import.meta.env.DEV ? <QuranLabSampleCheck /> : null}
                  </AudioProvider>
                </TooltipProvider>
              </NooraniProvider>
            </QuranProvider>
          </ProfileProvider>
        </ThemeProvider>
      </HelmetProvider>
    </RootErrorBoundary>
  );
};

export default AppShell;
