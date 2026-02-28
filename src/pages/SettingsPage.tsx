import React, { useState, useEffect } from 'react';
import { Type, Trash2, BookOpen, User, LogOut, LogIn, Languages, Mail, Palette, Headphones, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Header from '@/components/layout/Header';
import BottomNav from '@/components/layout/BottomNav';
import ReciterSelector from '@/components/settings/ReciterSelector';
import LanguageSelector from '@/components/settings/LanguageSelector';
import OfflineDownload from '@/components/settings/OfflineDownload';
import ExtendedThemeSelector from '@/components/settings/ExtendedThemeSelector';
import FrameSelector from '@/components/settings/FrameSelector';
import NotificationSettings from '@/components/settings/NotificationSettings';
import ProfileEditor from '@/components/profile/ProfileEditor';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useQuran } from '@/context/QuranContext';
import { useProfile } from '@/context/ProfileContext';
import { toast } from 'sonner';

const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { showTransliteration, setShowTransliteration, showTranslation, setShowTranslation, useTajweed, setUseTajweed, selectedEdition, setSelectedEdition, clearAllProgress } = useQuran();
  const { user, profile, signOut, isAuthenticated } = useProfile();
  const [showProfileEditor, setShowProfileEditor] = useState(false);

  // Force tajweed off (feature disabled but code preserved)
  useEffect(() => {
    if (useTajweed) setUseTajweed(false);
  }, []);

  const handleClearProgress = async () => {
    if (confirm('Are you sure you want to clear all progress? This cannot be undone.')) {
      await clearAllProgress();
      localStorage.removeItem('quran-progress');
      toast.success('Progress cleared successfully');
      window.location.reload();
    }
  };

  const handleSignOut = async () => {
    await signOut();
    toast.success('Signed out successfully');
  };

  return (
    <>
      {/* Fixed background image layer */}
      <div 
        className="fixed inset-0 bg-center -z-10"
        style={{ 
          backgroundImage: 'var(--app-background-image)',
          backgroundColor: 'hsl(var(--custom-background))',
          backgroundSize: 'var(--app-background-size, cover)',
          backgroundRepeat: 'var(--app-background-repeat, no-repeat)',
        }}
      />
      <div 
        className="fixed inset-0 -z-10"
        style={{ 
          backgroundColor: `hsl(var(--custom-background) / var(--app-background-overlay, 0))`
        }}
      />
      
      <div className="min-h-screen pb-20">
        <Header title="Settings" subtitle="Customize your experience" />

        <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
          {/* Account Section - always visible */}
          <div className="bg-card rounded-2xl p-5 border border-border">
            {isAuthenticated ? (
              <div className="space-y-4">
                <button
                  onClick={() => setShowProfileEditor(true)}
                  className="w-full flex items-center gap-4 text-left"
                >
                  <Avatar className="w-14 h-14 border-2 border-primary/20">
                    <AvatarImage src={profile?.avatar_url || undefined} />
                    <AvatarFallback className="bg-primary/10 text-primary text-lg">
                      {profile?.username?.charAt(0).toUpperCase() || <User className="w-6 h-6" />}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <p className="font-semibold text-foreground">{profile?.username || 'Set username'}</p>
                    <p className="text-sm text-muted-foreground">{user?.email}</p>
                  </div>
                </button>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={handleSignOut}
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign Out
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-muted rounded-full flex items-center justify-center">
                  <User className="w-6 h-6 text-muted-foreground" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-foreground">Guest</p>
                  <p className="text-sm text-muted-foreground">Sign in to save progress</p>
                </div>
                <Button onClick={() => navigate('/auth')}>
                  <LogIn className="w-4 h-4 mr-2" />
                  Sign In
                </Button>
              </div>
            )}
          </div>

          {/* Tabbed Settings */}
          <Tabs defaultValue="appearance" className="w-full">
            <TabsList className="w-full grid grid-cols-4 h-auto p-1 bg-card border border-border rounded-xl">
              <TabsTrigger value="appearance" className="flex flex-col items-center gap-1 py-2 text-xs data-[state=active]:bg-primary/10">
                <Palette className="w-4 h-4" />
                Appearance
              </TabsTrigger>
              <TabsTrigger value="reading" className="flex flex-col items-center gap-1 py-2 text-xs data-[state=active]:bg-primary/10">
                <BookOpen className="w-4 h-4" />
                Reading
              </TabsTrigger>
              <TabsTrigger value="audio" className="flex flex-col items-center gap-1 py-2 text-xs data-[state=active]:bg-primary/10">
                <Headphones className="w-4 h-4" />
                Audio
              </TabsTrigger>
              <TabsTrigger value="general" className="flex flex-col items-center gap-1 py-2 text-xs data-[state=active]:bg-primary/10">
                <Settings className="w-4 h-4" />
                General
              </TabsTrigger>
            </TabsList>

            {/* ── Appearance Tab ── */}
            <TabsContent value="appearance" className="mt-4 space-y-4">
              <div className="bg-card rounded-2xl p-5 border border-border">
                <ExtendedThemeSelector />
              </div>
              <div className="bg-card rounded-2xl p-5 border border-border">
                <FrameSelector />
              </div>
            </TabsContent>

            {/* ── Reading Tab ── */}
            <TabsContent value="reading" className="mt-4 space-y-4">
              {/* Translation Toggle */}
              <div className="bg-card rounded-2xl p-5 border border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                      <Languages className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">Translation</p>
                      <p className="text-sm text-muted-foreground">Show verse translation</p>
                    </div>
                  </div>
                  <Switch
                    checked={showTranslation}
                    onCheckedChange={setShowTranslation}
                  />
                </div>
              </div>

              {/* Transliteration Toggle */}
              <div className="bg-card rounded-2xl p-5 border border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                      <Type className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">Roman Script</p>
                      <p className="text-sm text-muted-foreground">Show transliteration</p>
                    </div>
                  </div>
                  <Switch
                    checked={showTransliteration}
                    onCheckedChange={setShowTransliteration}
                  />
                </div>
              </div>

              {/* Translation Edition */}
              <div className="bg-card rounded-2xl p-5 border border-border">
                <h3 className="text-sm font-medium text-muted-foreground mb-4 flex items-center gap-2">
                  <BookOpen className="w-4 h-4" />
                  Translation Edition
                  {selectedEdition && (
                    <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full ml-auto">
                      {selectedEdition.language}
                    </span>
                  )}
                </h3>
                {selectedEdition && (
                  <div className="mb-4 p-3 bg-muted/30 rounded-xl">
                    <p className="font-medium text-sm">{selectedEdition.author}</p>
                    <p className="text-xs text-muted-foreground">{selectedEdition.id}</p>
                  </div>
                )}
                <LanguageSelector
                  selectedEdition={selectedEdition}
                  onSelectEdition={setSelectedEdition}
                />
              </div>
            </TabsContent>

            {/* ── Audio Tab ── */}
            <TabsContent value="audio" className="mt-4 space-y-4">
              <div className="bg-card rounded-2xl p-5 border border-border">
                <ReciterSelector />
              </div>
              <div className="bg-card rounded-2xl p-5 border border-border">
                <OfflineDownload />
              </div>
            </TabsContent>

            {/* ── General Tab ── */}
            <TabsContent value="general" className="mt-4 space-y-4">
              <NotificationSettings />

              {/* Danger Zone */}
              <div className="bg-card rounded-2xl p-5 border border-destructive/30">
                <h3 className="text-sm font-medium text-destructive mb-3 flex items-center gap-2">
                  <Trash2 className="w-4 h-4" />
                  Danger Zone
                </h3>
                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={handleClearProgress}
                >
                  Clear All Progress
                </Button>
              </div>

              {/* Contact */}
              <div className="bg-card rounded-2xl p-5 border border-border">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                    <Mail className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">Contact Us</p>
                    <p className="text-sm text-muted-foreground">For inquiries or improvements</p>
                  </div>
                </div>
                <a
                  href="mailto:Nomadquran@outlook.com"
                  className="block mt-3 text-sm text-primary hover:underline text-center"
                >
                  Nomadquran@outlook.com
                </a>
              </div>
            </TabsContent>
          </Tabs>
        </main>

        <BottomNav />
        <ProfileEditor open={showProfileEditor} onOpenChange={setShowProfileEditor} />
      </div>
    </>
  );
};

export default SettingsPage;
