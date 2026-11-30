CREATE OR REPLACE FUNCTION private.get_dm_recipients_impl()
RETURNS TABLE (
  id text,
  username text,
  display_name text,
  bio text,
  is_verified boolean,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT p.id, p.username, p.display_name, p.bio, p.is_verified, p.avatar_url
  FROM public.profiles p
  WHERE p.auth_user_id IS NOT NULL
    AND p.auth_user_id::text = p.id
    AND p.id <> (SELECT auth.uid())::text
  ORDER BY p.created_at DESC
  LIMIT 1000;
$function$;

REVOKE ALL ON FUNCTION private.get_dm_recipients_impl() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION private.get_dm_recipients_impl() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_dm_recipients()
RETURNS TABLE (
  id text,
  username text,
  display_name text,
  bio text,
  is_verified boolean,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT * FROM private.get_dm_recipients_impl();
$function$;

REVOKE ALL ON FUNCTION public.get_dm_recipients() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_dm_recipients() TO authenticated;
