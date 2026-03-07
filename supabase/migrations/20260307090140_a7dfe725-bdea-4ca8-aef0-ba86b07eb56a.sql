
-- Add status column to user_follows
ALTER TABLE public.user_follows ADD COLUMN status text NOT NULL DEFAULT 'pending';

-- Update existing follows to accepted so current friendships aren't broken
UPDATE public.user_follows SET status = 'accepted';

-- Allow the target user to UPDATE (accept/decline) friend requests
CREATE POLICY "Users can respond to friend requests"
ON public.user_follows
FOR UPDATE
USING (auth.uid() = following_id)
WITH CHECK (auth.uid() = following_id);

-- Update activity_feed RLS to only show activities from accepted friends
DROP POLICY IF EXISTS "Users can view friends activities" ON public.activity_feed;
CREATE POLICY "Users can view friends activities"
ON public.activity_feed
FOR SELECT
USING (
  (user_id = auth.uid()) OR 
  (
    EXISTS (
      SELECT 1 FROM user_follows uf1
      WHERE uf1.follower_id = auth.uid() 
      AND uf1.following_id = activity_feed.user_id
      AND uf1.status = 'accepted'
    )
    AND EXISTS (
      SELECT 1 FROM user_follows uf2
      WHERE uf2.follower_id = activity_feed.user_id 
      AND uf2.following_id = auth.uid()
      AND uf2.status = 'accepted'
    )
  )
);

-- Update weekly_xp RLS to check accepted status
DROP POLICY IF EXISTS "Users can view own and league members weekly XP" ON public.weekly_xp;
CREATE POLICY "Users can view own and league members weekly XP"
ON public.weekly_xp
FOR SELECT
USING (
  (auth.uid() = user_id) OR 
  (EXISTS (
    SELECT 1 FROM league_members lm1
    JOIN league_members lm2 ON lm1.league_id = lm2.league_id
    WHERE lm1.user_id = auth.uid() AND lm2.user_id = weekly_xp.user_id
  )) OR 
  (
    EXISTS (
      SELECT 1 FROM user_follows uf1
      WHERE uf1.follower_id = auth.uid() AND uf1.following_id = weekly_xp.user_id AND uf1.status = 'accepted'
    )
    AND EXISTS (
      SELECT 1 FROM user_follows uf2
      WHERE uf2.follower_id = weekly_xp.user_id AND uf2.following_id = auth.uid() AND uf2.status = 'accepted'
    )
  )
);
