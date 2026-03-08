
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  username_value text;
  avatar_value text;
BEGIN
  username_value := new.raw_user_meta_data ->> 'username';
  avatar_value := new.raw_user_meta_data ->> 'avatar_url';
  
  IF username_value IS NOT NULL THEN
    IF LENGTH(username_value) < 3 THEN
      username_value := NULL;
    ELSIF LENGTH(username_value) > 50 THEN
      username_value := LEFT(username_value, 50);
    END IF;
    
    IF username_value IS NOT NULL AND username_value !~ '^[a-zA-Z0-9_-]+$' THEN
      username_value := regexp_replace(username_value, '[^a-zA-Z0-9_-]', '', 'g');
      IF LENGTH(username_value) < 3 THEN
        username_value := NULL;
      END IF;
    END IF;
    
    -- Check for offensive content
    IF username_value IS NOT NULL AND NOT public.is_username_clean(username_value) THEN
      username_value := NULL;
    END IF;
  END IF;

  INSERT INTO public.profiles (id, username, avatar_url)
  VALUES (new.id, username_value, avatar_value);
  
  RETURN new;
END;
$function$;
