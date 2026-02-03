-- Fix PUBLIC_DATA_EXPOSURE: Restrict weekly_xp reads to authenticated users only
-- This prevents anonymous tracking of user activity patterns

-- Drop the existing overly permissive policy
DROP POLICY IF EXISTS "Weekly XP is viewable by everyone" ON public.weekly_xp;

-- Create a more restrictive policy for authenticated users only
CREATE POLICY "Authenticated users can view weekly XP"
ON public.weekly_xp FOR SELECT
USING (auth.uid() IS NOT NULL);