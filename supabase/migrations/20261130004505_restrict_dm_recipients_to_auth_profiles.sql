CREATE OR REPLACE FUNCTION private.is_auth_profile(target_profile_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = target_profile_id
      AND p.auth_user_id IS NOT NULL
      AND p.auth_user_id::text = p.id
  );
$function$;

REVOKE ALL ON FUNCTION private.is_auth_profile(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_auth_profile(text) TO authenticated;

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

REVOKE ALL ON FUNCTION public.get_dm_recipients() FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_dm_recipients() TO authenticated;

DROP POLICY IF EXISTS "Conversation creators add initial members" ON public.conversation_members;
CREATE POLICY "Conversation creators add initial members"
ON public.conversation_members
FOR INSERT
TO authenticated
WITH CHECK (
  private.is_conversation_creator(conversation_id)
  AND private.is_auth_profile(user_id)
);
