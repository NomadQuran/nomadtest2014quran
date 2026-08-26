CREATE TABLE public.noorani_progress (
  user_id UUID NOT NULL PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  completed_lessons JSONB NOT NULL DEFAULT '[]'::jsonb,
  review_items JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_score INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.noorani_progress TO authenticated;
GRANT ALL ON public.noorani_progress TO service_role;

ALTER TABLE public.noorani_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own noorani progress"
  ON public.noorani_progress FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_noorani_progress_updated_at
  BEFORE UPDATE ON public.noorani_progress
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();