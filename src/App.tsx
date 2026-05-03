import { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { ProfileProvider } from "@/context/ProfileContext";
import { QuranProvider } from "@/context/QuranContext";
import NotificationChecker from "@/components/learn/NotificationChecker";
import ThemeInitializer from "@/components/ThemeInitializer";
import { ScrollToTop } from "./components/ScrollToTop";
import { AudioProvider } from "@/context/AudioContext";
import MiniPlayer from "@/components/layout/MiniPlayer";
import PWAUpdatePrompt from "@/components/PWAUpdatePrompt";
import PageTransition from "@/components/layout/PageTransition";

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
                <ScrollToTop />
                <MiniPlayer />
                <Suspense fallback={<div className="min-h-screen bg-background" />}>
                  <PageTransition>
                    <Routes>
                      <Route path="/" element={<Index />} />
                      <Route path="/auth" element={<AuthPage />} />
                      <Route path="/surah/:surahNumber" element={<SurahPage />} />
                      <Route path="/learn" element={<LearnPage />} />
                      <Route path="/progress" element={<ProgressPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="/friends" element={<FriendsPage />} />
                      <Route path="/admin" element={<AdminPage />} />
                      <Route path="/halaqa/:sessionId" element={<HalaqaPage />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </PageTransition>
                </Suspense>
              </AudioProvider>
            </BrowserRouter>
          </TooltipProvider>
        </QuranProvider>
      </ProfileProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
