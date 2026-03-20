
CREATE TABLE public.league_challenge_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES public.league_challenges(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  sessions_completed integer NOT NULL DEFAULT 0,
  total_correct integer NOT NULL DEFAULT 0,
  total_questions integer NOT NULL DEFAULT 0,
  score integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(challenge_id, user_id)
);

ALTER TABLE public.league_challenge_scores ENABLE ROW LEVEL SECURITY;

-- Members can view scores for challenges in their leagues
CREATE POLICY "Members can view challenge scores"
ON public.league_challenge_scores FOR SELECT TO public
USING (
  EXISTS (
    SELECT 1 FROM public.league_challenges lc
    WHERE lc.id = league_challenge_scores.challenge_id
    AND public.is_league_member(auth.uid(), lc.league_id)
  )
);

-- Users can insert/update their own scores
CREATE POLICY "Users can insert own scores"
ON public.league_challenge_scores FOR INSERT TO public
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own scores"
ON public.league_challenge_scores FOR UPDATE TO public
USING (auth.uid() = user_id);
