-- Fix user_follows visibility: Restrict to own follows and connections
DROP POLICY IF EXISTS "Users can view all follows" ON public.user_follows;
CREATE POLICY "Users can view relevant follows"
ON public.user_follows FOR SELECT
USING (
  auth.uid() = follower_id  -- Can see who you follow
  OR auth.uid() = following_id  -- Can see who follows you
  OR EXISTS (  -- Can see follows of people you follow (for friend discovery)
    SELECT 1 FROM public.user_follows uf
    WHERE uf.follower_id = auth.uid() 
    AND uf.following_id = user_follows.follower_id
  )
);

-- Fix weekly_xp visibility: Restrict to own data or league members
DROP POLICY IF EXISTS "Authenticated users can view weekly XP" ON public.weekly_xp;
CREATE POLICY "Users can view own and league members weekly XP"
ON public.weekly_xp FOR SELECT
USING (
  auth.uid() = user_id  -- Can always see your own data
  OR EXISTS (  -- Can see data of users in the same league
    SELECT 1 FROM public.league_members lm1
    INNER JOIN public.league_members lm2 ON lm1.league_id = lm2.league_id
    WHERE lm1.user_id = auth.uid() 
    AND lm2.user_id = weekly_xp.user_id
  )
  OR EXISTS (  -- Can see data of users you follow
    SELECT 1 FROM public.user_follows uf
    WHERE uf.follower_id = auth.uid()
    AND uf.following_id = weekly_xp.user_id
  )
);