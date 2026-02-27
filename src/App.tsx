import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { ProfileProvider } from "@/context/ProfileContext";
import { QuranProvider } from "@/context/QuranContext";
import { AudioPlayerProvider } from "@/context/AudioPlayerContext";
import NotificationChecker from "@/components/learn/NotificationChecker";
import ThemeInitializer from "@/components/ThemeInitializer";
import MiniPlayer from "@/components/layout/MiniPlayer";
import Index from "./pages/Index";
import SurahPage from "./pages/SurahPage";
import LearnPage from "./pages/LearnPage";
import ProgressPage from "./pages/ProgressPage";
import SettingsPage from "./pages/SettingsPage";
import AuthPage from "./pages/AuthPage";
import NotFound from "./pages/NotFound";
import { ScrollToTop } from "./components/ScrollToTop";

const queryClient = new QueryClient();

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
    <QueryClientProvider client={queryClient}>
      <ProfileProvider>
        <QuranProvider>
          <AudioPlayerProvider>
            <ThemeInitializer />
            <NotificationChecker />
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <BrowserRouter>
                <ScrollToTop />
                <MiniPlayer />
                <Routes>
                  <Route path="/" element={<Index />} />
                  <Route path="/auth" element={<AuthPage />} />
                  <Route path="/surah/:surahNumber" element={<SurahPage />} />
                  <Route path="/learn" element={<LearnPage />} />
                  <Route path="/progress" element={<ProgressPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </BrowserRouter>
            </TooltipProvider>
          </AudioPlayerProvider>
        </QuranProvider>
      </ProfileProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
