-- Preserve the username chosen during signup when it is available.
-- Add a deterministic suffix only when another profile already uses that username.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  base_username text;
  candidate text;
BEGIN
  base_username := pg_catalog.lower(
    pg_catalog.regexp_replace(
      COALESCE(
        new.raw_user_meta_data->>'username',
        pg_catalog.split_part(COALESCE(new.email, 'user'), '@', 1)
      ),
      '[^a-z0-9_]+',
      '_',
      'g'
    )
  );
  base_username := pg_catalog.btrim(base_username, '_');

  IF base_username = '' THEN
    base_username := 'user';
  END IF;

  base_username := pg_catalog.left(base_username, 27);

  BEGIN
    INSERT INTO public.profiles (id, auth_user_id, username, display_name)
    VALUES (
      new.id::text,
      new.id,
      base_username,
      COALESCE(NULLIF(pg_catalog.btrim(new.raw_user_meta_data->>'display_name'), ''), base_username)
    )
    ON CONFLICT (auth_user_id) DO NOTHING;
  EXCEPTION WHEN unique_violation THEN
    candidate := pg_catalog.left(base_username, 18) || '_' ||
      pg_catalog.substr(pg_catalog.replace(new.id::text, '-', ''), 1, 8);

    INSERT INTO public.profiles (id, auth_user_id, username, display_name)
    VALUES (
      new.id::text,
      new.id,
      candidate,
      COALESCE(NULLIF(pg_catalog.btrim(new.raw_user_meta_data->>'display_name'), ''), base_username)
    )
    ON CONFLICT (auth_user_id) DO NOTHING;
  END;

  RETURN new;
END;
$function$;
