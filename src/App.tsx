import { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { ThemeProvider } from "next-themes";
import { ProfileProvider } from "@/context/ProfileContext";
import { QuranProvider } from "@/context/QuranContext";
import NotificationChecker from "@/components/learn/NotificationChecker";
import ThemeInitializer from "@/components/ThemeInitializer";
import { ScrollToTop } from "./components/ScrollToTop";
import { AudioProvider } from "@/context/AudioContext";
import MiniPlayer from "@/components/layout/MiniPlayer";
import PWAUpdatePrompt from "@/components/PWAUpdatePrompt";
import PageTransition from "@/components/PageTransition";
import TabSwipeNavigator from "@/components/TabSwipeNavigator";
import BackgroundLayer from "@/components/layout/BackgroundLayer";
import GlobalBottomNav from "@/components/layout/GlobalBottomNav";

// Lazy-loaded pages
const Index = lazy(() => import("./pages/Index"));
const SurahPage = lazy(() => import("./pages/SurahPage"));
const LearnPage = lazy(() => import("./pages/LearnPage"));
const ProgressPage = lazy(() => import("./pages/ProgressPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const FriendsPage = lazy(() => import("./pages/FriendsPage"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const HalaqaPage = lazy(() => import("./pages/HalaqaPage"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

const App = () => (
  <HelmetProvider>
  <ThemeProvider attribute="class" defaultTheme="dark" forcedTheme="dark" enableSystem={false}>
    <QueryClientProvider client={queryClient}>
      <ProfileProvider>
        <QuranProvider>
          <ThemeInitializer />
          <PWAUpdatePrompt />
          <NotificationChecker />
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <AudioProvider>
                <BackgroundLayer />
                <ScrollToTop />
                <TabSwipeNavigator />
                <MiniPlayer />
                <GlobalBottomNav />
                <Suspense fallback={<div className="min-h-screen bg-background" />}>
                  <Routes>
                    <Route path="/" element={<PageTransition><Index /></PageTransition>} />
                    <Route path="/auth" element={<PageTransition><AuthPage /></PageTransition>} />
                    <Route path="/surah/:surahNumber" element={<PageTransition><SurahPage /></PageTransition>} />
                    <Route path="/learn" element={<PageTransition><LearnPage /></PageTransition>} />
                    <Route path="/progress" element={<PageTransition><ProgressPage /></PageTransition>} />
                    <Route path="/settings" element={<PageTransition><SettingsPage /></PageTransition>} />
                    <Route path="/friends" element={<PageTransition><FriendsPage /></PageTransition>} />
                    <Route path="/admin" element={<PageTransition><AdminPage /></PageTransition>} />
                    <Route path="/halaqa/:sessionId" element={<PageTransition><HalaqaPage /></PageTransition>} />
                    <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
                  </Routes>
                </Suspense>
              </AudioProvider>
            </BrowserRouter>
          </TooltipProvider>
        </QuranProvider>
      </ProfileProvider>
    </QueryClientProvider>
  </ThemeProvider>
  </HelmetProvider>
);

export default App;
