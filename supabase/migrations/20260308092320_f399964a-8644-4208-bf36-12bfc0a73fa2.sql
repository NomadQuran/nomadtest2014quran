
-- Add username_changes counter to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username_changes integer NOT NULL DEFAULT 0;

-- Create trigger to enforce max 2 username changes and auto-increment counter
CREATE OR REPLACE FUNCTION public.enforce_username_change_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Only act when username is actually changing
  IF OLD.username IS DISTINCT FROM NEW.username THEN
    -- Allow setting username for the first time (from NULL)
    IF OLD.username IS NULL THEN
      RETURN NEW;
    END IF;

    -- Check limit
    IF OLD.username_changes >= 2 THEN
      RAISE EXCEPTION 'Username change limit reached. You can only change your username 2 times.';
    END IF;

    -- Increment counter
    NEW.username_changes := OLD.username_changes + 1;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_username_change_limit_trigger ON public.profiles;
CREATE TRIGGER enforce_username_change_limit_trigger
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_username_change_limit();
