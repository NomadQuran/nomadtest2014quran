
-- Add missing settings columns to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS background_image text DEFAULT 'mosque';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS background_opacity double precision DEFAULT 0.6;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS frame_variant text DEFAULT 'classic';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS frame_color text DEFAULT 'gold';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS custom_theme_colors jsonb DEFAULT NULL;
