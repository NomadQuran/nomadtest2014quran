CREATE TABLE public.league_lesson_plans (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  league_id uuid NOT NULL REFERENCES public.friend_leagues(id) ON DELETE CASCADE,
  created_by uuid NOT NULL,
  surah_number integer NOT NULL,
  ayahs_per_day integer NOT NULL DEFAULT 5,
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (league_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.league_lesson_plans TO authenticated;
GRANT ALL ON public.league_lesson_plans TO service_role;
ALTER TABLE public.league_lesson_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view their league plan"
ON public.league_lesson_plans FOR SELECT TO authenticated
USING (public.is_league_member(auth.uid(), league_id));

CREATE POLICY "Admins can create league plan"
ON public.league_lesson_plans FOR INSERT TO authenticated
WITH CHECK (public.is_league_admin_or_leader(auth.uid(), league_id) AND created_by = auth.uid());

CREATE POLICY "Admins can update league plan"
ON public.league_lesson_plans FOR UPDATE TO authenticated
USING (public.is_league_admin_or_leader(auth.uid(), league_id));

CREATE POLICY "Admins can delete league plan"
ON public.league_lesson_plans FOR DELETE TO authenticated
USING (public.is_league_admin_or_leader(auth.uid(), league_id));

CREATE TRIGGER update_league_lesson_plans_updated_at
BEFORE UPDATE ON public.league_lesson_plans
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.league_plan_progress (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  plan_id uuid NOT NULL REFERENCES public.league_lesson_plans(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES public.friend_leagues(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  completed_days jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (plan_id, user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.league_plan_progress TO authenticated;
GRANT ALL ON public.league_plan_progress TO service_role;
ALTER TABLE public.league_plan_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view league plan progress"
ON public.league_plan_progress FOR SELECT TO authenticated
USING (public.is_league_member(auth.uid(), league_id));

CREATE POLICY "Members can record their own progress"
ON public.league_plan_progress FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND public.is_league_member(auth.uid(), league_id));

CREATE POLICY "Members can update their own progress"
ON public.league_plan_progress FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Members can delete their own progress"
ON public.league_plan_progress FOR DELETE TO authenticated
USING (user_id = auth.uid());

CREATE TRIGGER update_league_plan_progress_updated_at
BEFORE UPDATE ON public.league_plan_progress
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_league_plan_progress_plan ON public.league_plan_progress(plan_id);