-- Halaqa: live, leader-driven group reading sessions inside a league.
-- Leader controls surah + current ayah + audio playback state.
-- Followers subscribe via Realtime and mirror leader state.

CREATE TABLE public.halaqa_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL,
  leader_id uuid NOT NULL,
  surah_number integer NOT NULL,
  current_ayah integer NOT NULL DEFAULT 1,
  reciter_id text NOT NULL DEFAULT 'abdul_basit_murattal',
  is_playing boolean NOT NULL DEFAULT false,
  playback_position double precision NOT NULL DEFAULT 0,
  -- Wall-clock anchor: when the leader last hit play. Followers compute
  -- expected position = playback_position + (now - playback_started_at)
  -- to compensate for network/render latency.
  playback_started_at timestamptz,
  status text NOT NULL DEFAULT 'active', -- 'active' | 'ended'
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_halaqa_sessions_league_active
  ON public.halaqa_sessions (league_id) WHERE status = 'active';
CREATE INDEX idx_halaqa_sessions_leader ON public.halaqa_sessions (leader_id);

CREATE TABLE public.halaqa_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.halaqa_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  left_at timestamptz,
  UNIQUE (session_id, user_id)
);

CREATE INDEX idx_halaqa_participants_session
  ON public.halaqa_participants (session_id) WHERE left_at IS NULL;

ALTER TABLE public.halaqa_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.halaqa_participants ENABLE ROW LEVEL SECURITY;

-- Sessions: any league member can see league sessions; only admins/leaders
-- can create; only the leader can update/end their own session.
CREATE POLICY "Members can view league halaqa sessions"
  ON public.halaqa_sessions FOR SELECT
  USING (public.is_league_member(auth.uid(), league_id));

CREATE POLICY "Admins and leaders can start halaqa"
  ON public.halaqa_sessions FOR INSERT
  WITH CHECK (
    public.is_league_admin_or_leader(auth.uid(), league_id)
    AND auth.uid() = leader_id
  );

CREATE POLICY "Leader can update own halaqa"
  ON public.halaqa_sessions FOR UPDATE
  USING (auth.uid() = leader_id)
  WITH CHECK (auth.uid() = leader_id);

CREATE POLICY "Leader or league admin can delete halaqa"
  ON public.halaqa_sessions FOR DELETE
  USING (
    auth.uid() = leader_id
    OR public.is_league_admin_or_leader(auth.uid(), league_id)
  );

-- Participants: visible to anyone in the same league; users manage their own row.
CREATE POLICY "Members can view halaqa participants"
  ON public.halaqa_participants FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.halaqa_sessions s
      WHERE s.id = halaqa_participants.session_id
        AND public.is_league_member(auth.uid(), s.league_id)
    )
  );

CREATE POLICY "Users can join halaqa as themselves"
  ON public.halaqa_participants FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.halaqa_sessions s
      WHERE s.id = halaqa_participants.session_id
        AND public.is_league_member(auth.uid(), s.league_id)
        AND s.status = 'active'
    )
  );

CREATE POLICY "Users can update own participation"
  ON public.halaqa_participants FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can leave halaqa"
  ON public.halaqa_participants FOR DELETE
  USING (auth.uid() = user_id);

-- updated_at trigger
CREATE TRIGGER trg_halaqa_sessions_updated_at
  BEFORE UPDATE ON public.halaqa_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Realtime: emit full row on UPDATE so followers get the new state.
ALTER TABLE public.halaqa_sessions REPLICA IDENTITY FULL;
ALTER TABLE public.halaqa_participants REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.halaqa_sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.halaqa_participants;