-- Preserve the existing admin read policy without re-entering users RLS.
-- Install with the migration owner. This helper accepts no user-controlled ID.
BEGIN;
CREATE SCHEMA IF NOT EXISTS ifx_private;
REVOKE CREATE ON SCHEMA ifx_private FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION ifx_private.current_profile_is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users AS u
    WHERE u.id = (SELECT auth.uid()) AND u.role = 'admin'
  )
$$;
REVOKE ALL ON FUNCTION ifx_private.current_profile_is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION ifx_private.current_profile_is_admin() TO authenticated;
-- Fail on unexpected schema drift instead of creating a new permissive policy.
ALTER POLICY "Admins can view all users" ON public.users
  USING ((SELECT ifx_private.current_profile_is_admin()));
COMMIT;
