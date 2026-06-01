ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS surah_bookmarks jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS bookmark_folders jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS bookmark_folder_items jsonb NOT NULL DEFAULT '[]'::jsonb;