
-- Table for memorization progress (marked ayahs, spaced repetition)
CREATE TABLE public.memorization_progress (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  surah_number INTEGER NOT NULL,
  ayah_number INTEGER NOT NULL,
  level INTEGER NOT NULL DEFAULT 0,
  last_reviewed TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  next_review TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, surah_number, ayah_number)
);

ALTER TABLE public.memorization_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own progress"
  ON public.memorization_progress FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own progress"
  ON public.memorization_progress FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own progress"
  ON public.memorization_progress FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own progress"
  ON public.memorization_progress FOR DELETE
  USING (auth.uid() = user_id);

CREATE INDEX idx_memorization_progress_user ON public.memorization_progress(user_id);
CREATE INDEX idx_memorization_progress_review ON public.memorization_progress(user_id, next_review);

-- Trigger for updated_at
CREATE TRIGGER update_memorization_progress_updated_at
  BEFORE UPDATE ON public.memorization_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Table for user learning stats (achievements, review stats, daily stats, course progress)
CREATE TABLE public.user_learning_data (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  user_stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  daily_stats JSONB NOT NULL DEFAULT '[]'::jsonb,
  ayah_review_stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  arabic_review_stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  harakat_progress JSONB NOT NULL DEFAULT '{}'::jsonb,
  hisn_bookmarks JSONB NOT NULL DEFAULT '[]'::jsonb,
  daily_challenge JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.user_learning_data ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own learning data"
  ON public.user_learning_data FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own learning data"
  ON public.user_learning_data FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own learning data"
  ON public.user_learning_data FOR UPDATE
  USING (auth.uid() = user_id);

CREATE INDEX idx_user_learning_data_user ON public.user_learning_data(user_id);

-- Trigger for updated_at
CREATE TRIGGER update_user_learning_data_updated_at
  BEFORE UPDATE ON public.user_learning_data
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
