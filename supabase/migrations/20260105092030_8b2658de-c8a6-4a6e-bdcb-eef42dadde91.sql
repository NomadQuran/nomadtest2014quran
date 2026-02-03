-- Create recitation_scores table
CREATE TABLE public.recitation_scores (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  surah_number INTEGER NOT NULL,
  ayah_number INTEGER NOT NULL,
  score INTEGER NOT NULL CHECK (score >= 0 AND score <= 100),
  feedback TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index for faster queries
CREATE INDEX idx_recitation_scores_user_id ON public.recitation_scores(user_id);
CREATE INDEX idx_recitation_scores_surah_ayah ON public.recitation_scores(surah_number, ayah_number);

-- Enable Row Level Security
ALTER TABLE public.recitation_scores ENABLE ROW LEVEL SECURITY;

-- Users can view their own scores
CREATE POLICY "Users can view their own scores"
ON public.recitation_scores
FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own scores
CREATE POLICY "Users can insert their own scores"
ON public.recitation_scores
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can delete their own scores
CREATE POLICY "Users can delete their own scores"
ON public.recitation_scores
FOR DELETE
USING (auth.uid() = user_id);