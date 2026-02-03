-- Create table for weekly XP tracking
CREATE TABLE public.weekly_xp (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  xp integer NOT NULL DEFAULT 0,
  week_start date NOT NULL DEFAULT date_trunc('week', now())::date,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, week_start)
);

-- Enable RLS
ALTER TABLE public.weekly_xp ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Weekly XP is viewable by everyone"
ON public.weekly_xp
FOR SELECT
USING (true);

CREATE POLICY "Users can insert their own weekly XP"
ON public.weekly_xp
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own weekly XP"
ON public.weekly_xp
FOR UPDATE
USING (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER update_weekly_xp_updated_at
BEFORE UPDATE ON public.weekly_xp
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();