-- Create friend_leagues table for private competition groups
CREATE TABLE public.friend_leagues (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  creator_id UUID NOT NULL,
  invite_code TEXT NOT NULL DEFAULT substr(md5(random()::text), 1, 8),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(invite_code)
);

-- Create league_members table
CREATE TABLE public.league_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  league_id UUID NOT NULL REFERENCES public.friend_leagues(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(league_id, user_id)
);

-- Enable RLS
ALTER TABLE public.friend_leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.league_members ENABLE ROW LEVEL SECURITY;

-- RLS for friend_leagues: members can view leagues they belong to
CREATE POLICY "Users can view leagues they are members of"
ON public.friend_leagues
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.league_members
    WHERE league_members.league_id = friend_leagues.id
    AND league_members.user_id = auth.uid()
  )
);

-- Creators can insert leagues
CREATE POLICY "Users can create leagues"
ON public.friend_leagues
FOR INSERT
WITH CHECK (auth.uid() = creator_id);

-- Admins can update their leagues
CREATE POLICY "League admins can update leagues"
ON public.friend_leagues
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.league_members
    WHERE league_members.league_id = friend_leagues.id
    AND league_members.user_id = auth.uid()
    AND league_members.role = 'admin'
  )
);

-- Admins can delete their leagues
CREATE POLICY "League admins can delete leagues"
ON public.friend_leagues
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.league_members
    WHERE league_members.league_id = friend_leagues.id
    AND league_members.user_id = auth.uid()
    AND league_members.role = 'admin'
  )
);

-- RLS for league_members: members can view other members in their leagues
CREATE POLICY "Members can view league members"
ON public.league_members
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.league_members lm
    WHERE lm.league_id = league_members.league_id
    AND lm.user_id = auth.uid()
  )
);

-- Users can join leagues (insert themselves)
CREATE POLICY "Users can join leagues"
ON public.league_members
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Admins can remove members, members can leave
CREATE POLICY "Users can leave or admins can remove members"
ON public.league_members
FOR DELETE
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM public.league_members lm
    WHERE lm.league_id = league_members.league_id
    AND lm.user_id = auth.uid()
    AND lm.role = 'admin'
  )
);

-- Trigger for updated_at
CREATE TRIGGER update_friend_leagues_updated_at
BEFORE UPDATE ON public.friend_leagues
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();