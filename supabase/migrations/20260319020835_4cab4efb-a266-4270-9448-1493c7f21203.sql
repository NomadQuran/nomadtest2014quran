
-- Create a security definer function to check league membership (avoids recursive RLS)
CREATE OR REPLACE FUNCTION public.is_league_member(_user_id uuid, _league_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.league_members
    WHERE user_id = _user_id AND league_id = _league_id
  )
$$;

-- Drop the old recursive SELECT policy
DROP POLICY IF EXISTS "Members can view league members" ON public.league_members;

-- Create a non-recursive SELECT policy using the security definer function
CREATE POLICY "Members can view league members"
ON public.league_members
FOR SELECT
TO public
USING (public.is_league_member(auth.uid(), league_id));
