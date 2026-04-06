
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS arabic_font_size double precision DEFAULT 0.9,
  ADD COLUMN IF NOT EXISTS tajweed_font_size double precision DEFAULT 0.9,
  ADD COLUMN IF NOT EXISTS word_by_word_mode boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS pinned_ayahs jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS ayah_bookmarks jsonb DEFAULT '[]'::jsonb;
