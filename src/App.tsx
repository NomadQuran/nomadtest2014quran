import { Suspense, lazy, type ComponentType } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { ThemeProvider } from "next-themes";
import { ProfileProvider } from "@/context/ProfileContext";
import { QuranProvider } from "@/context/QuranContext";
import { NooraniProvider } from "@/context/NooraniContext";
import NotificationChecker from "@/components/learn/NotificationChecker";
import ThemeInitializer from "@/components/ThemeInitializer";
import { ScrollToTop } from "./components/ScrollToTop";
import { AudioProvider } from "@/context/AudioContext";
import MiniPlayer from "@/components/layout/MiniPlayer";
import PWAUpdatePrompt from "@/components/PWAUpdatePrompt";
import PageTransition from "@/components/PageTransition";
import TabSwipeNavigator from "@/components/TabSwipeNavigator";
import BackgroundLayer from "@/components/layout/BackgroundLayer";
import BackdropWarmer from "@/components/layout/BackdropWarmer";
import GlobalBottomNav from "@/components/layout/GlobalBottomNav";

const lazyWithReload = <T extends ComponentType<unknown>>(loader: () => Promise<{ default: T }>) =>
  lazy(async () => {
    try {
      const mod = await loader();
      sessionStorage.removeItem('nomad-lazy-import-reload');
      return mod;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const isChunkError = /dynamically imported module|Importing a module script failed|error loading dynamically/i.test(message);
      if (
        typeof window !== 'undefined' &&
        isChunkError &&
        sessionStorage.getItem('nomad-lazy-import-reload') !== '1'
      ) {
        sessionStorage.setItem('nomad-lazy-import-reload', '1');
        const w = window as unknown as { __nqRecover?: (force: boolean) => void };
        if (w.__nqRecover) w.__nqRecover(true);
        else window.location.reload();
        return new Promise<never>(() => undefined);
      }
      // Falls through to RootErrorBoundary, which shows a Reload button.
      throw error;
    }
  });

// Lazy-loaded pages
const Index = lazyWithReload(() => import("./pages/Index"));
const SurahPage = lazyWithReload(() => import("./pages/SurahPage"));
const LearnPage = lazyWithReload(() => import("./pages/LearnPage"));
const ProgressPage = lazyWithReload(() => import("./pages/ProgressPage"));
const SettingsPage = lazyWithReload(() => import("./pages/SettingsPage"));
const FriendsPage = lazyWithReload(() => import("./pages/FriendsPage"));
const AuthPage = lazyWithReload(() => import("./pages/AuthPage"));
const AdminPage = lazyWithReload(() => import("./pages/AdminPage"));
const HalaqaPage = lazyWithReload(() => import("./pages/HalaqaPage"));
const NooraniPage = lazyWithReload(() => import("./pages/NooraniPage"));
const LessonPlanPage = lazyWithReload(() => import("./pages/LessonPlanPage"));
const LessonPlanSessionPage = lazyWithReload(() => import("./pages/LessonPlanSessionPage"));
const LessonPlanReviewPage = lazyWithReload(() => import("./pages/LessonPlanReviewPage"));
const SharedRecitationSessionPage = lazyWithReload(() => import("./pages/SharedRecitationSessionPage"));

const NooraniAudioTimingPage = lazyWithReload(() => import("./components/noorani/NooraniAudioTimingPage"));
const NotFound = lazyWithReload(() => import("./pages/NotFound"));
const MushafAnnotatorPage = lazyWithReload(() => import("./pages/MushafAnnotatorPage"));
const NooraniAnnotatorPage = lazyWithReload(() => import("./pages/NooraniAnnotatorPage"));


const queryClient = new QueryClient();

const App = () => (
  <HelmetProvider>
  <ThemeProvider attribute="class" defaultTheme="dark" forcedTheme="dark" enableSystem={false}>
    <QueryClientProvider client={queryClient}>
      <ProfileProvider>
        <QuranProvider>
        <NooraniProvider>
          <ThemeInitializer />
          <PWAUpdatePrompt />
          <NotificationChecker />
          <TooltipProvider>
            <Toaster />
            <Sonner />
            {/* Mounted above the Router so route changes never touch it. */}
            <BackgroundLayer />
            <BackdropWarmer />
            <BrowserRouter>
              <AudioProvider>
                <ScrollToTop />
                <TabSwipeNavigator />
                <MiniPlayer />
                <GlobalBottomNav />

                <Suspense fallback={<div className="min-h-screen bg-transparent" />}>
                  <Routes>
                    <Route path="/" element={<PageTransition><Index /></PageTransition>} />
                    <Route path="/auth" element={<PageTransition><AuthPage /></PageTransition>} />
                    <Route path="/surah/:surahNumber" element={<PageTransition><SurahPage /></PageTransition>} />
                    <Route path="/learn" element={<PageTransition><LearnPage /></PageTransition>} />
                    <Route path="/progress" element={<PageTransition><ProgressPage /></PageTransition>} />
                    <Route path="/settings" element={<PageTransition><SettingsPage /></PageTransition>} />
                    <Route path="/friends" element={<PageTransition><FriendsPage /></PageTransition>} />
                     <Route path="/admin" element={<PageTransition><AdminPage /></PageTransition>} />
                     <Route path="/admin/mushaf-annotator" element={<PageTransition><MushafAnnotatorPage /></PageTransition>} />
                     <Route path="/admin/noorani-annotator" element={<PageTransition><NooraniAnnotatorPage /></PageTransition>} />
                     <Route path="/admin/noorani-audio" element={<PageTransition><NooraniAudioTimingPage /></PageTransition>} />
                    <Route path="/halaqa/:sessionId" element={<PageTransition><HalaqaPage /></PageTransition>} />
                    <Route path="/noorani" element={<PageTransition><NooraniPage /></PageTransition>} />
                    <Route path="/plan" element={<PageTransition><LessonPlanPage /></PageTransition>} />
                    <Route path="/plan/:surahNumber/day/:day" element={<PageTransition><LessonPlanSessionPage /></PageTransition>} />
                    <Route path="/plan/:surahNumber/review" element={<PageTransition><LessonPlanReviewPage /></PageTransition>} />
                    <Route path="/recitation/:id" element={<PageTransition><SharedRecitationSessionPage /></PageTransition>} />


                    <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
                  </Routes>
                </Suspense>
              </AudioProvider>
            </BrowserRouter>
          </TooltipProvider>
        </NooraniProvider>
        </QuranProvider>
      </ProfileProvider>
    </QueryClientProvider>
  </ThemeProvider>
  </HelmetProvider>
);

export default App;
