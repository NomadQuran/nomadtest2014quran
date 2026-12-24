import React, { useState, useEffect } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Type, Trash2, BookOpen, User, LogOut, LogIn, Languages, Mail, Palette, Headphones, Users, Shield, Globe } from 'lucide-react';
import { useNavigate } from '@/lib/router-compat';
import Header from '@/components/layout/Header';
import ReciterSelector from '@/components/settings/ReciterSelector';
import LanguageSelector from '@/components/settings/LanguageSelector';
import OfflineDownload from '@/components/settings/OfflineDownload';
import MushafPagesDownload from '@/components/settings/MushafPagesDownload';
import TajweedThemeSelector from '@/components/settings/TajweedThemeSelector';
import FontSizeSelector from '@/components/settings/FontSizeSelector';
import ExtendedThemeSelector from '@/components/settings/ExtendedThemeSelector';
import ThemeSelector from '@/components/settings/ThemeSelector';

import FrameSelector from '@/components/settings/FrameSelector';
import NotificationSettings from '@/components/settings/NotificationSettings';
import AudioDiagnostics from '@/components/settings/AudioDiagnostics';
import MyAiKeySection from '@/components/settings/MyAiKeySection';
import AppUpdateChecker from '@/components/settings/AppUpdateChecker';
import ProfileEditor from '@/components/profile/ProfileEditor';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useQuran } from '@/context/QuranContext';
import { useProfile } from '@/context/ProfileContext';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';

const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { showTransliteration, setShowTransliteration, showTranslation, setShowTranslation, useTajweed, setUseTajweed, tajweedColorMode, setTajweedColorMode, selectedEdition, setSelectedEdition, clearAllProgress } = useQuran();
  const { user, profile, signOut, isAuthenticated } = useProfile();
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('settings-tab') || 'appearance');

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    sessionStorage.setItem('settings-tab', value);
  };

  // Restore scroll position
  useEffect(() => {
    const saved = sessionStorage.getItem('settings-scroll');
    if (saved) {
      const y = parseInt(saved, 10);
      requestAnimationFrame(() => window.scrollTo(0, y));
    }
    const onScroll = () => sessionStorage.setItem('settings-scroll', String(window.scrollY));
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!user) { setIsAdmin(false); return; }
    supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle()
      .then(({ data }) => setIsAdmin(!!data));
  }, [user]);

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
      <div className="min-h-screen pb-20">
        <Header title="Settings" subtitle="Customize your experience" />

        <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
          {/* Account Section — always visible */}
          <div className="bg-card rounded-2xl p-5 border border-border">
            {isAuthenticated ? (
              <div className="space-y-4">
                <button
                  onClick={() => setShowProfileEditor(true)}
                  className="w-full flex items-center gap-4 text-left"
                >
                  <Avatar className="w-14 h-14 border-2 border-primary/20">
                    <AvatarImage src={resolveAvatarUrl(profile?.avatar_url)} />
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
          <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
            <TabsList className="w-full grid grid-cols-5 h-auto bg-card border border-border rounded-2xl p-1">
              {[
                { value: 'appearance', icon: Palette, label: 'Theme' },
                { value: 'reading', icon: BookOpen, label: 'Reading' },
                { value: 'audio', icon: Headphones, label: 'Audio' },
                { value: 'friends', icon: Users, label: 'Friends' },
                { value: 'general', icon: User, label: 'General' },
              ].map(tab => (
                <TabsTrigger
                  key={tab.value}
                  value={tab.value}
                  className={cn(
                    "flex flex-col items-center gap-1 py-2 px-1 rounded-xl text-xs",
                    "data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"
                  )}
                >
                  <tab.icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>

            {/* Appearance */}
            <TabsContent value="appearance" className="space-y-4 mt-4">
              <div className="bg-card rounded-2xl p-5 border border-border">
                <ThemeSelector />
              </div>
              <div className="bg-card rounded-2xl p-5 border border-border">
                <ExtendedThemeSelector />
              </div>

              <div className="bg-card rounded-2xl p-5 border border-border">
                <FrameSelector />
              </div>
            </TabsContent>

            {/* Reading */}
            <TabsContent value="reading" className="space-y-4 mt-4">
              {/* Translation Toggle */}
              <div className="bg-card rounded-2xl p-5 border border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                      <Globe className="w-5 h-5 text-primary" />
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

              {/* Tajweed Toggle */}
              <div className="bg-card rounded-2xl p-5 border border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-accent/10 rounded-xl flex items-center justify-center">
                      <BookOpen className="w-5 h-5 text-accent" />
                    </div>
                    <div>
                      <p className="font-medium">Tajweed Script</p>
                      <p className="text-sm text-muted-foreground">Color-coded pronunciation rules</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {useTajweed && (
                      <div className="flex items-center rounded-full bg-muted p-0.5 text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => setTajweedColorMode('dark')}
                          className={cn(
                            'px-2.5 py-1 rounded-full transition-colors',
                            tajweedColorMode === 'dark' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground',
                          )}
                          aria-pressed={tajweedColorMode === 'dark'}
                        >
                          Dark
                        </button>
                        <button
                          type="button"
                          onClick={() => setTajweedColorMode('light')}
                          className={cn(
                            'px-2.5 py-1 rounded-full transition-colors',
                            tajweedColorMode === 'light' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground',
                          )}
                          aria-pressed={tajweedColorMode === 'light'}
                        >
                          Light
                        </button>
                      </div>
                    )}
                    <Switch
                      checked={useTajweed}
                      onCheckedChange={setUseTajweed}
                    />
                  </div>
                </div>
              </div>

              <div className="bg-card rounded-2xl p-5 border border-border">
                <TajweedThemeSelector />
              </div>

              <div className="bg-card rounded-2xl p-5 border border-border">
                <FontSizeSelector />
              </div>

              {/* Language & Translation Selection */}
              <div className="bg-card rounded-2xl p-5 border border-border">
                <h3 className="text-sm font-medium text-muted-foreground mb-4 flex items-center gap-2">
                  <BookOpen className="w-4 h-4" />
                  Translation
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

            {/* Audio */}
            <TabsContent value="audio" className="space-y-4 mt-4">

              <div className="bg-card rounded-2xl p-5 border border-border">
                <ReciterSelector />
              </div>

              <MyAiKeySection />
            </TabsContent>

            {/* Friends */}
            <TabsContent value="friends" className="space-y-4 mt-4">
              <div 
                className="bg-card rounded-2xl p-5 border border-border text-center py-10 cursor-pointer hover:border-primary/30 transition-colors"
                onClick={() => navigate('/friends')}
              >
                <Users className="w-10 h-10 text-primary mx-auto mb-3" />
                <p className="font-medium text-foreground">Friends & Social</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Chat, compete, and track each other's progress.
                </p>
                <Button className="mt-4" onClick={() => navigate('/friends')}>
                  Open Friends
                </Button>
              </div>

              {/* Admin Panel - only visible to admins */}
              {isAdmin && (
                <div 
                  className="bg-card rounded-2xl p-5 border border-border text-center py-6 cursor-pointer hover:border-primary/30 transition-colors"
                  onClick={() => navigate('/admin')}
                >
                  <Shield className="w-8 h-8 text-destructive mx-auto mb-2" />
                  <p className="font-medium text-foreground">Admin Panel</p>
                  <p className="text-sm text-muted-foreground mt-1">Review flagged accounts</p>
                  <Button variant="outline" className="mt-3" onClick={() => navigate('/admin')}>
                    Open Admin
                  </Button>
                </div>
              )}

              {/* Mushaf Annotator - admin only */}
              {isAdmin && (
                <div
                  className="bg-card rounded-2xl p-5 border border-border text-center py-6 cursor-pointer hover:border-primary/30 transition-colors"
                  onClick={() => navigate('/admin/mushaf-annotator')}
                >
                  <Shield className="w-8 h-8 text-primary mx-auto mb-2" />
                  <p className="font-medium text-foreground">Mushaf Annotator</p>
                  <p className="text-sm text-muted-foreground mt-1">Mark ayah regions on mushaf pages</p>
                  <Button variant="outline" className="mt-3" onClick={() => navigate('/admin/mushaf-annotator')}>
                    Open Annotator
                  </Button>
                </div>
              )}
            </TabsContent>

            {/* General */}
            <TabsContent value="general" className="space-y-4 mt-4">
              {/* Notifications */}
              <NotificationSettings />

              {/* Offline Download */}
              <div className="bg-card rounded-2xl p-5 border border-border">
                <OfflineDownload />
              </div>

              {/* Mushaf page images */}
              <div className="bg-card rounded-2xl p-5 border border-border">
                <MushafPagesDownload />
              </div>

              {/* App Update Checker */}
              <AppUpdateChecker />

              {/* Audio Diagnostics — admin-only debugging aid for screen-off playback */}
              {isAdmin && <AudioDiagnostics />}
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


        <ProfileEditor open={showProfileEditor} onOpenChange={setShowProfileEditor} />
      </div>
    </>
  );
};

export default SettingsPage;
