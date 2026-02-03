-- Add user settings columns to profiles table
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS reciter_id TEXT DEFAULT 'abdul_basit_murattal',
ADD COLUMN IF NOT EXISTS translation_edition JSONB DEFAULT NULL,
ADD COLUMN IF NOT EXISTS show_transliteration BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS show_translation BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS use_tajweed BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS tajweed_theme_id TEXT DEFAULT 'classic',
ADD COLUMN IF NOT EXISTS color_scheme TEXT DEFAULT 'emerald-gold',
ADD COLUMN IF NOT EXISTS theme_mode TEXT DEFAULT 'system';

-- Add index for faster profile lookups
CREATE INDEX IF NOT EXISTS idx_profiles_id ON public.profiles(id);