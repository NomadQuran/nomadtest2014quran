DROP POLICY IF EXISTS "Anyone can check ban status" ON public.banned_users;
CREATE POLICY "Users can check own ban status" ON public.banned_users FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Anyone can view annotations" ON public.mushaf_annotations;
CREATE POLICY "Admins can view annotations" ON public.mushaf_annotations FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Anyone can find leagues by invite code" ON public.friend_leagues;
CREATE POLICY "Members and creators can view leagues" ON public.friend_leagues FOR SELECT TO authenticated USING (creator_id = auth.uid() OR public.is_league_member(auth.uid(), id));

CREATE OR REPLACE FUNCTION public.find_league_by_invite_code(_code text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.friend_leagues WHERE auth.uid() IS NOT NULL AND invite_code = lower(trim(_code)) LIMIT 1
$$;
REVOKE EXECUTE ON FUNCTION public.find_league_by_invite_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_league_by_invite_code(text) TO authenticated;

DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Signed-in users can view profiles" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);