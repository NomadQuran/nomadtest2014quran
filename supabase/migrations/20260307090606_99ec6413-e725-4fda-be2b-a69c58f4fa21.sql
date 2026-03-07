
-- Create a function to check for offensive usernames
CREATE OR REPLACE FUNCTION public.is_username_clean(uname text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  lower_name text := lower(uname);
  blocked_words text[] := ARRAY[
    'fuck','shit','ass','bitch','dick','cock','pussy','cunt','nigger','nigga',
    'faggot','fag','whore','slut','bastard','damn','hell','penis','vagina',
    'retard','rape','nazi','hitler','porn','sex','nude','naked','anus',
    'dildo','boob','tits','wank','cum','jizz','hentai','milf','thot',
    'onlyfans','xnxx','pornhub','xvideos','brazzers',
    'kaffir','kafir','haram_user','shaitan','iblis',
    'admin','moderator','system','support','official','staff'
  ];
  word text;
BEGIN
  IF uname IS NULL OR length(uname) < 3 THEN
    RETURN false;
  END IF;
  
  FOREACH word IN ARRAY blocked_words LOOP
    IF lower_name LIKE '%' || word || '%' THEN
      RETURN false;
    END IF;
  END LOOP;
  
  RETURN true;
END;
$$;

-- Update handle_new_user to reject offensive usernames
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  username_value text;
BEGIN
  username_value := new.raw_user_meta_data ->> 'username';
  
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

  INSERT INTO public.profiles (id, username)
  VALUES (new.id, username_value);
  
  RETURN new;
END;
$function$;

-- Also add a constraint-like check for profile updates
CREATE OR REPLACE FUNCTION public.validate_username_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.username IS NOT NULL AND NOT public.is_username_clean(NEW.username) THEN
    RAISE EXCEPTION 'Username contains inappropriate content';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER check_username_on_update
  BEFORE UPDATE OF username ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_username_update();
