
-- Create league_challenges table
CREATE TABLE public.league_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.friend_leagues(id) ON DELETE CASCADE,
  created_by uuid NOT NULL,
  surah_number integer NOT NULL,
  deadline timestamp with time zone NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'active'
);

-- Enable RLS
ALTER TABLE public.league_challenges ENABLE ROW LEVEL SECURITY;

-- Members can view challenges in their leagues
CREATE POLICY "Members can view league challenges"
ON public.league_challenges
FOR SELECT TO public
USING (public.is_league_member(auth.uid(), league_id));

-- Admins and leaders can create challenges
CREATE OR REPLACE FUNCTION public.is_league_admin_or_leader(_user_id uuid, _league_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.league_members
    WHERE user_id = _user_id 
      AND league_id = _league_id 
      AND role IN ('admin', 'leader')
  )
$$;

CREATE POLICY "Admins and leaders can create challenges"
ON public.league_challenges
FOR INSERT TO public
WITH CHECK (
  public.is_league_admin_or_leader(auth.uid(), league_id)
  AND auth.uid() = created_by
);

-- Admins and leaders can delete challenges
CREATE POLICY "Admins and leaders can delete challenges"
ON public.league_challenges
FOR DELETE TO public
USING (public.is_league_admin_or_leader(auth.uid(), league_id));

-- Update league_members to support 'leader' role (already text, just need RLS for promoting)
-- Allow admins to update members (promote to leader)
CREATE POLICY "Admins can update member roles"
ON public.league_members
FOR UPDATE TO public
USING (
  EXISTS (
    SELECT 1 FROM public.league_members lm
    WHERE lm.league_id = league_members.league_id
      AND lm.user_id = auth.uid()
      AND lm.role = 'admin'
  )
);
