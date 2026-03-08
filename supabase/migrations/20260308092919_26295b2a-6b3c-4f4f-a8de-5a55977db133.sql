
CREATE OR REPLACE FUNCTION public.is_username_clean(uname text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  lower_name text := lower(uname);
  blocked_words text[] := ARRAY[
    'fuck','shit','ass','bitch','dick','cock','pussy','cunt','nigger','nigga',
    'faggot','fag','whore','slut','bastard','damn','hell','penis','vagina',
    'retard','rape','nazi','hitler','porn','sex','nude','naked','anus',
    'dildo','boob','tits','wank','cum','jizz','hentai','milf','thot',
    'onlyfans','xnxx','pornhub','xvideos','brazzers',
    'kaffir','kafir','haram_user','shaitan','iblis',
    'admin','moderator','system','support','official','staff',
    'prophet','mohamed','mohammad','mohammed','muhammad','muhammed','muhamad',
    'aisha','ayesha','aysha','aesha',
    'pbuh','pdf',
    'yearold','years','year','yrs','yr',
    'old','olde',
    'six','6ix','s1x',
    'nine','n1ne','9ine',
    'marry','married','marriage','marries','marrying',
    'consummate','consumate','consummated','consumated','consummation',
    'sex','sexx','s3x',
    'momo','m0m0','m0mo','mom0','moe','m0e',
    'pedo','p3do','ped0','p3d0','pedophile','pedofile','pedofil','pedophil',
    'phile','phil3','ph1le','ph1l3','f1le','fil3','f1l3','file',
    'pdffile',
    'virgin','v1rgin','virg1n','v1rg1n','virgen','vergine',
    'slave','slav3','sl4ve','sl4v3',
    'captive','capt1ve','c4ptive','c4pt1ve'
  ];
  word text;
  stripped text;
BEGIN
  IF uname IS NULL OR length(uname) < 3 THEN
    RETURN false;
  END IF;

  stripped := regexp_replace(lower_name, '[^a-z]', '', 'g');

  FOREACH word IN ARRAY blocked_words LOOP
    IF lower_name LIKE '%' || word || '%' THEN
      RETURN false;
    END IF;
    IF stripped LIKE '%' || word || '%' THEN
      RETURN false;
    END IF;
  END LOOP;

  IF lower_name ~ '[69]' THEN
    RETURN false;
  END IF;

  RETURN true;
END;
$function$;
