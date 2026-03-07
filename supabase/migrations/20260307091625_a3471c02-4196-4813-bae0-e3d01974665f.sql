
-- Tighten the insert policies - only allow inserting records for yourself (the flagging edge function uses service role)
DROP POLICY IF EXISTS "System can insert flagged users" ON public.flagged_users;
DROP POLICY IF EXISTS "System can insert bans" ON public.banned_users;

-- Edge function uses service role key which bypasses RLS, so we don't need permissive insert policies
-- Admins can still insert via their admin policy
