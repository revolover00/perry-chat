REVOKE ALL ON FUNCTION public.drop_friendship_on_block() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_message_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_group_member_role() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_group_member_role_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_message_limits() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_group_message_limits() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_story_limits() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;