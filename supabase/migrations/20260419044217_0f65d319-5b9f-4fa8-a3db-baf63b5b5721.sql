ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS learn_card_theme JSONB;