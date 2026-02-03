-- Add a policy to allow finding leagues by invite code (for joining)
CREATE POLICY "Anyone can find leagues by invite code"
ON public.friend_leagues
FOR SELECT
USING (true);

-- Drop the old restrictive policy
DROP POLICY IF EXISTS "Users can view leagues they are members of" ON public.friend_leagues;