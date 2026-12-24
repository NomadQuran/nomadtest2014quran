import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import type { TablesUpdate } from '@/integrations/supabase/types';
import { supabase } from '@/integrations/supabase/client';
import { User } from '@supabase/supabase-js';
import { Json } from '@/integrations/supabase/types';
import { applyLearnTheme, parseLearnThemeFromJson, saveLearnTheme } from '@/lib/learnTheme';
import { hydrateBookmarksFromProfile } from '@/lib/bookmarkCloudSync';
import { getPendingSignupProfile, clearPendingSignupProfile } from '@/lib/pendingSignupProfile';

export interface UserSettings {
  reciter_id: string;
  translation_edition: Json | null;
  show_transliteration: boolean;
  show_translation: boolean;
  use_tajweed: boolean;
  tajweed_theme_id: string;
  color_scheme: string;
  theme_mode: string;
  background_image: string;
  background_opacity: number;
  frame_variant: string;
  frame_color: string;
  custom_theme_colors: Json | null;
  favorite_editions: Json | null;
  arabic_font_size: number;
  tajweed_font_size: number;
  word_by_word_mode: boolean;
  pinned_ayahs: Json | null;
  ayah_bookmarks: Json | null;
}

export interface Profile {
  id: string;
  username: string | null;
  avatar_url: string | null;
  xp: number;
  level: number;
  streak: number;
  username_changes: number;
  created_at: string;
  updated_at: string;
  // Settings
  reciter_id: string;
  translation_edition: Json | null;
  show_transliteration: boolean;
  show_translation: boolean;
  use_tajweed: boolean;
  tajweed_theme_id: string;
  color_scheme: string;
  theme_mode: string;
  background_image: string;
  background_opacity: number;
  frame_variant: string;
  frame_color: string;
  custom_theme_colors: Json | null;
  favorite_editions: Json | null;
  arabic_font_size: number;
  tajweed_font_size: number;
  word_by_word_mode: boolean;
  pinned_ayahs: Json | null;
  ayah_bookmarks: Json | null;
  learn_card_theme: Json | null;
}

interface ProfileContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  settingsLoaded: boolean;
  updateProfile: (updates: Partial<Omit<Profile, 'translation_edition'>> & { translation_edition?: Json | null | undefined }) => Promise<{ error: Error | null }>;
  updateSettings: (settings: Partial<Omit<UserSettings, 'translation_edition'>> & { translation_edition?: Json | null | undefined }) => Promise<{ error: Error | null }>;
  uploadAvatar: (file: File) => Promise<{ error: unknown; url: string | null }>;
  syncXP: (xp: number, level: number, streak: number) => Promise<void>;
  addWeeklyXP: (xpToAdd: number) => Promise<void>;
  signOut: () => Promise<void>;
  isAuthenticated: boolean;
}

const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

export const ProfileProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    // Track which user ID we've already fetched to prevent double-fetch
    let fetchedUserId: string | null = null;

    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_, session) => {
        setUser(session?.user ?? null);
        
        if (session?.user) {
          // Skip if we already fetched for this user (from getSession)
          if (fetchedUserId === session.user.id) return;
          fetchedUserId = session.user.id;
          // Defer profile fetch to avoid deadlock
          setTimeout(() => {
            fetchProfile(session.user.id);
          }, 0);
        } else {
          fetchedUserId = null;
          setProfile(null);
          setSettingsLoaded(false);
          setLoading(false);
        }
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchedUserId = session.user.id;
        fetchProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string) => {
    try {
      // Use maybeSingle() to handle case where profile doesn't exist yet
      let { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;

      // Apply the username/avatar chosen at signup (survives email confirmation)
      const pending = getPendingSignupProfile();
      if (pending && data && !data.username) {
        const { data: patched } = await supabase
          .from('profiles')
          .update({ username: pending.username, avatar_url: pending.avatar_url || null })
          .eq('id', userId)
          .select()
          .maybeSingle();
        if (patched) {
          data = patched;
          clearPendingSignupProfile();
        }
      } else if (pending && data?.username) {
        clearPendingSignupProfile();
      }

      // If no profile exists, create one
      if (!data) {
        console.log('No profile found, creating one...');
        const { data: newProfile, error: insertError } = await supabase
          .from('profiles')
          .insert({
            id: userId,
            ...(pending ? { username: pending.username, avatar_url: pending.avatar_url || null } : {}),
          })
          .select()
          .single();
        
        if (insertError) {
          console.error('Error creating profile:', insertError);
          setLoading(false);
          return;
        }
        if (pending) clearPendingSignupProfile();
        
        
        // Use the newly created profile
        const profileData: Profile = {
          id: newProfile.id,
          username: newProfile.username,
          avatar_url: newProfile.avatar_url,
          xp: newProfile.xp,
          level: newProfile.level,
          streak: newProfile.streak,
          created_at: newProfile.created_at,
          updated_at: newProfile.updated_at,
          reciter_id: newProfile.reciter_id || 'mishary',
          translation_edition: newProfile.translation_edition,
          show_transliteration: newProfile.show_transliteration ?? true,
          show_translation: newProfile.show_translation ?? true,
          use_tajweed: newProfile.use_tajweed ?? false,
          tajweed_theme_id: newProfile.tajweed_theme_id || 'classic',
          color_scheme: newProfile.color_scheme || 'nude-green',
          theme_mode: newProfile.theme_mode || 'system',
          background_image: (newProfile as any).background_image || 'mosque',
          background_opacity: (newProfile as any).background_opacity ?? 0.6,
          frame_variant: (newProfile as any).frame_variant || 'classic',
          frame_color: (newProfile as any).frame_color || 'gold',
          custom_theme_colors: (newProfile as any).custom_theme_colors || null,
          favorite_editions: (newProfile as any).favorite_editions || null,
          username_changes: (newProfile as any).username_changes ?? 0,
          arabic_font_size: (newProfile as any).arabic_font_size ?? 0.9,
          tajweed_font_size: (newProfile as any).tajweed_font_size ?? 0.9,
          word_by_word_mode: (newProfile as any).word_by_word_mode ?? false,
          pinned_ayahs: (newProfile as any).pinned_ayahs || null,
          ayah_bookmarks: (newProfile as any).ayah_bookmarks || null,
          learn_card_theme: (newProfile as any).learn_card_theme || null,
        };
        
        setProfile(profileData);
        setSettingsLoaded(true);
        setLoading(false);
        return;
      }
      
      // Type cast the data properly
      const profileData: Profile = {
        id: data.id,
        username: data.username,
        avatar_url: data.avatar_url,
        xp: data.xp,
        level: data.level,
        streak: data.streak,
        created_at: data.created_at,
        updated_at: data.updated_at,
        reciter_id: data.reciter_id || 'mishary',
        translation_edition: data.translation_edition,
        show_transliteration: data.show_transliteration ?? true,
        show_translation: data.show_translation ?? true,
        use_tajweed: data.use_tajweed ?? false,
        background_image: (data as any).background_image || 'mosque',
        background_opacity: (data as any).background_opacity ?? 0.6,
        frame_variant: (data as any).frame_variant || 'classic',
        frame_color: (data as any).frame_color || 'gold',
        custom_theme_colors: (data as any).custom_theme_colors || null,
        tajweed_theme_id: data.tajweed_theme_id || 'classic',
        color_scheme: data.color_scheme || 'nude-green',
        theme_mode: data.theme_mode || 'system',
        favorite_editions: (data as any).favorite_editions || null,
        username_changes: (data as any).username_changes ?? 0,
        arabic_font_size: (data as any).arabic_font_size ?? 0.9,
        tajweed_font_size: (data as any).tajweed_font_size ?? 0.9,
        word_by_word_mode: (data as any).word_by_word_mode ?? false,
        pinned_ayahs: (data as any).pinned_ayahs || null,
        ayah_bookmarks: (data as any).ayah_bookmarks || null,
        learn_card_theme: (data as any).learn_card_theme || null,
      };
      
      // Hydrate Learn-card theme from cloud (cloud wins on first load)
      const cloudLearnTheme = parseLearnThemeFromJson((data as any).learn_card_theme);
      if (cloudLearnTheme) {
        saveLearnTheme(cloudLearnTheme);
      } else {
        applyLearnTheme(JSON.parse(localStorage.getItem('learn-card-theme') || 'null') || {
          quiz: { card: '140 14% 15%', arabic: '40 25% 88%', translation: '0 0% 95%' },
          practice: { card: '140 14% 15%', arabic: '40 25% 88%', translation: '0 0% 95%' },
          review: { card: '140 14% 15%', arabic: '40 25% 88%', translation: '0 0% 95%' },
        });
      }
      
      hydrateBookmarksFromProfile(data);

      setProfile(profileData);
      setSettingsLoaded(true);
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateProfile = useCallback(async (updates: Partial<Omit<Profile, 'translation_edition'>> & { translation_edition?: Json | null | undefined }) => {
    if (!user) return { error: new Error('Not authenticated') };

    try {
      const { error } = await supabase
        .from('profiles')
        .update(updates as unknown as TablesUpdate<'profiles'>)
        .eq('id', user.id);

      if (error) throw error;
      
      setProfile(prev => prev ? ({ ...prev, ...updates } as Profile) : null);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  }, [user]);

  const updateSettings = useCallback(async (settings: Partial<Omit<UserSettings, 'translation_edition'>> & { translation_edition?: Json | null | undefined }) => {
    if (!user) return { error: new Error('Not authenticated') };

    try {
      const { error } = await supabase
        .from('profiles')
        .update(settings as unknown as TablesUpdate<'profiles'>)
        .eq('id', user.id);

      if (error) throw error;
      
      setProfile(prev => prev ? ({ ...prev, ...settings } as Profile) : null);
      return { error: null };
    } catch (error) {
      console.error('Error updating settings:', error);
      return { error: error as Error };
    }
  }, [user]);

  const uploadAvatar = useCallback(async (file: File) => {
    if (!user) return { error: new Error('Not authenticated'), url: null };

    const fileExt = file.name.split('.').pop();
    const filePath = `${user.id}/avatar.${fileExt}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      await updateProfile({ avatar_url: publicUrl });

      return { error: null, url: publicUrl };
    } catch (error) {
      return { error, url: null };
    }
  }, [user, updateProfile]);

  const syncXP = useCallback(async (xp: number, level: number, streak: number) => {
    if (!user) return;
    const prevLevel = profile?.level || 1;
    const prevStreak = profile?.streak || 0;
    const prevXP = profile?.xp || 0;
    await updateProfile({ xp, level, streak });

    // Post activity feed events for milestones
    try {
      if (level > prevLevel) {
        await supabase.from('activity_feed').insert([{
          user_id: user.id,
          event_type: 'level_up',
          event_data: { level } as any,
        }]);
      }
      if (streak > prevStreak && streak > 0 && streak % 7 === 0) {
        await supabase.from('activity_feed').insert([{
          user_id: user.id,
          event_type: 'streak',
          event_data: { days: streak } as any,
        }]);
      }
      const xpMilestones = [100, 500, 1000, 2500, 5000, 10000, 25000, 50000];
      for (const milestone of xpMilestones) {
        if (xp >= milestone && prevXP < milestone) {
          await supabase.from('activity_feed').insert([{
            user_id: user.id,
            event_type: 'xp_milestone',
            event_data: { xp: milestone } as any,
          }]);
          break;
        }
      }
    } catch (err) {
      console.error('Activity feed post error:', err);
    }
  }, [user, profile, updateProfile]);

  const addWeeklyXP = useCallback(async (xpToAdd: number) => {
    if (!user) return;
    
    const weekStart = getWeekStart();
    
    // Use a single upsert with raw SQL increment via RPC or fallback
    const { data: existing } = await supabase
      .from('weekly_xp')
      .select('id, xp')
      .eq('user_id', user.id)
      .eq('week_start', weekStart!)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('weekly_xp')
        .update({ xp: existing.xp + xpToAdd })
        .eq('id', existing.id);
    } else {
      await supabase
        .from('weekly_xp')
        .upsert(
          { user_id: user.id, xp: xpToAdd, week_start: weekStart },
          { onConflict: 'user_id,week_start' }
        );
    }
  }, [user]);

  const getWeekStart = () => {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Monday
    const monday = new Date(now.setDate(diff));
    return monday.toISOString().split('T')[0]!;
  };

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setSettingsLoaded(false);
  }, []);

  const contextValue = useMemo(() => ({
    user,
    profile,
    loading,
    settingsLoaded,
    updateProfile,
    updateSettings,
    uploadAvatar,
    syncXP,
    addWeeklyXP,
    signOut,
    isAuthenticated: !!user,
  }), [user, profile, loading, settingsLoaded, updateProfile, updateSettings, uploadAvatar, syncXP, addWeeklyXP, signOut]);

  return (
    <ProfileContext.Provider value={contextValue}>
      {children}
    </ProfileContext.Provider>
  );
};

export const useProfile = () => {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error('useProfile must be used within a ProfileProvider');
  }
  return context;
};
