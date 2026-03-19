
-- Fix recursive RLS on league_members UPDATE policy
DROP POLICY IF EXISTS "Admins can update member roles" ON public.league_members;

CREATE POLICY "Admins can update member roles"
ON public.league_members
FOR UPDATE TO public
USING (public.is_league_admin_or_leader(auth.uid(), league_id));
