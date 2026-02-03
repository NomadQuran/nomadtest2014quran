-- Update handle_new_user function with username validation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  username_value text;
BEGIN
  -- Extract and validate username
  username_value := new.raw_user_meta_data ->> 'username';
  
  -- Validate username length (3-50 characters)
  IF username_value IS NOT NULL THEN
    IF LENGTH(username_value) < 3 THEN
      username_value := NULL; -- Set to NULL if too short, profile can be updated later
    ELSIF LENGTH(username_value) > 50 THEN
      username_value := LEFT(username_value, 50); -- Truncate if too long
    END IF;
    
    -- Sanitize: only allow alphanumeric, underscores, and hyphens
    IF username_value IS NOT NULL AND username_value !~ '^[a-zA-Z0-9_-]+$' THEN
      -- Remove invalid characters
      username_value := regexp_replace(username_value, '[^a-zA-Z0-9_-]', '', 'g');
      -- If nothing left after sanitization, set to NULL
      IF LENGTH(username_value) < 3 THEN
        username_value := NULL;
      END IF;
    END IF;
  END IF;

  INSERT INTO public.profiles (id, username)
  VALUES (new.id, username_value);
  
  RETURN new;
END;
$$;