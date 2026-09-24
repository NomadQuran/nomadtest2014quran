CREATE TABLE public.shared_recitations (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  surah_number integer NOT NULL,
  audio_path text NOT NULL,
  duration_seconds double precision NOT NULL DEFAULT 0,
  total_ayahs integer NOT NULL DEFAULT 0,
  ayah_timings jsonb NOT NULL DEFAULT '{}'::jsonb,
  marks jsonb NOT NULL DEFAULT '{}'::jsonb,
  target_type text NOT NULL,
  target_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.shared_recitations TO authenticated;
GRANT ALL ON public.shared_recitations TO service_role;

ALTER TABLE public.shared_recitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Senders can create their own shared recitations"
ON public.shared_recitations FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND target_type IN ('friend', 'league'));

CREATE POLICY "Sender, recipient or league members can view a shared recitation"
ON public.shared_recitations FOR SELECT TO authenticated
USING (
  auth.uid() = user_id
  OR (target_type = 'friend' AND target_id = auth.uid())
  OR (target_type = 'league' AND public.is_league_member(auth.uid(), target_id))
);

CREATE POLICY "Senders can delete their own shared recitations"
ON public.shared_recitations FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE INDEX idx_shared_recitations_target ON public.shared_recitations (target_type, target_id, created_at DESC);
CREATE INDEX idx_shared_recitations_user ON public.shared_recitations (user_id, created_at DESC);

CREATE TRIGGER update_shared_recitations_updated_at
BEFORE UPDATE ON public.shared_recitations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();