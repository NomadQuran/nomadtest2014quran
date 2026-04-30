ALTER TABLE public.halaqa_sessions
  ADD COLUMN IF NOT EXISTS content_type text NOT NULL DEFAULT 'quran';

ALTER TABLE public.halaqa_sessions
  DROP CONSTRAINT IF EXISTS halaqa_sessions_content_type_check;

ALTER TABLE public.halaqa_sessions
  ADD CONSTRAINT halaqa_sessions_content_type_check
  CHECK (content_type IN ('quran', 'hisn'));