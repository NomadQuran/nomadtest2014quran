
CREATE TABLE public.league_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.friend_leagues(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  content text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.league_messages ENABLE ROW LEVEL SECURITY;

-- Members can view messages in their leagues
CREATE POLICY "Members can view league messages"
ON public.league_messages FOR SELECT TO public
USING (public.is_league_member(auth.uid(), league_id));

-- Members can send messages in their leagues
CREATE POLICY "Members can send league messages"
ON public.league_messages FOR INSERT TO public
WITH CHECK (auth.uid() = user_id AND public.is_league_member(auth.uid(), league_id));

-- Enable realtime for league messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.league_messages;
