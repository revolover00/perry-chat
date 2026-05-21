REVOKE EXECUTE ON FUNCTION public.current_profile_id() FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_profile_id() TO authenticated;