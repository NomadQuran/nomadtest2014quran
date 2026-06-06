ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS tajweed_color_mode TEXT NOT NULL DEFAULT 'dark'
CHECK (tajweed_color_mode IN ('dark', 'light'));

UPDATE public.profiles
SET tajweed_color_mode = 'dark'
WHERE tajweed_color_mode IS NULL;