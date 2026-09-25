ALTER TABLE public.shared_recitations
  ADD COLUMN expires_at timestamp with time zone,
  ADD COLUMN downloaded_at timestamp with time zone,
  ADD COLUMN audio_deleted_at timestamp with time zone;

CREATE INDEX idx_shared_recitations_expires ON public.shared_recitations (expires_at)
  WHERE audio_deleted_at IS NULL;