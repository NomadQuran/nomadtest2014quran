-- Fix 1: Update user_follows SELECT policy to only show direct relationships
-- Remove the second-degree connections exposure
DROP POLICY IF EXISTS "Users can view relevant follows" ON public.user_follows;

CREATE POLICY "Users can view relevant follows" 
ON public.user_follows 
FOR SELECT 
USING (
  (auth.uid() = follower_id) OR (auth.uid() = following_id)
);

-- Fix 2: Update weekly_xp SELECT policy to restrict to own data, league members, and MUTUAL follows only
-- This prevents one-way followers from seeing activity without consent
DROP POLICY IF EXISTS "Users can view own and league members weekly XP" ON public.weekly_xp;

CREATE POLICY "Users can view own and league members weekly XP" 
ON public.weekly_xp 
FOR SELECT 
USING (
  (auth.uid() = user_id) 
  OR (EXISTS (
    SELECT 1
    FROM (league_members lm1
      JOIN league_members lm2 ON (lm1.league_id = lm2.league_id))
    WHERE (lm1.user_id = auth.uid()) AND (lm2.user_id = weekly_xp.user_id)
  ))
  OR (
    -- Only allow if it's a MUTUAL follow (both directions exist)
    EXISTS (
      SELECT 1 FROM user_follows uf1
      WHERE uf1.follower_id = auth.uid() AND uf1.following_id = weekly_xp.user_id
    )
    AND EXISTS (
      SELECT 1 FROM user_follows uf2
      WHERE uf2.follower_id = weekly_xp.user_id AND uf2.following_id = auth.uid()
    )
  )
);