-- 1. Helper: exact story visibility check (mirrors stories_select_visible)
CREATE OR REPLACE FUNCTION public.can_view_story(_story_id uuid, _viewer uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.stories s
    WHERE s.id = _story_id
      AND s.expires_at > now()
      AND NOT public.is_blocked_between(s.profile_id, _viewer)
      AND (
        s.profile_id = _viewer
        OR s.audience = 'public'
        OR (
          public.are_friends(s.profile_id, _viewer)
          AND (
            s.audience = 'friends'
            OR (s.audience = 'friends_except' AND NOT public.is_story_excluded(s.id, _viewer))
            OR (s.audience = 'close' AND public.is_close_friend(s.profile_id, _viewer))
          )
        )
      )
  );
$$;

-- 2. Media access: exact suffix matching + story audience enforcement
CREATE OR REPLACE FUNCTION public.can_read_media(_path text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (split_part(_path, '/', 1) = auth.uid()::text)
    OR EXISTS (
      SELECT 1 FROM public.messages m
      JOIN public.profiles p ON p.id IN (m.sender_id, m.receiver_id)
      WHERE p.auth_user_id = auth.uid()
        AND (right(m.media_url, length(_path)) = _path OR right(m.content, length(_path)) = _path)
    )
    OR EXISTS (
      SELECT 1 FROM public.group_messages gm
      JOIN public.group_members me ON me.group_id = gm.group_id
      JOIN public.profiles p ON p.id = me.profile_id
      WHERE p.auth_user_id = auth.uid()
        AND (right(gm.media_url, length(_path)) = _path OR right(gm.content, length(_path)) = _path)
    )
    OR EXISTS (
      SELECT 1 FROM public.stories s
      WHERE right(s.media_url, length(_path)) = _path
        AND public.can_view_story(s.id, public.current_profile_id())
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles pr
      WHERE right(pr.avatar_url, length(_path)) = _path
    )
    OR EXISTS (
      SELECT 1 FROM public.groups g
      JOIN public.group_members me2 ON me2.group_id = g.id
      JOIN public.profiles p2 ON p2.id = me2.profile_id
      WHERE right(g.avatar_url, length(_path)) = _path
        AND p2.auth_user_id = auth.uid()
    );
$$;

-- 3. Profiles must belong to the signed-in user
DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (auth_user_id = auth.uid());

-- 4. Receivers may only change read state
CREATE OR REPLACE FUNCTION public.guard_message_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE me uuid;
BEGIN
  me := public.current_profile_id();
  IF NEW.sender_id IS DISTINCT FROM OLD.sender_id
     OR NEW.receiver_id IS DISTINCT FROM OLD.receiver_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Cannot modify message ownership';
  END IF;
  IF me = OLD.receiver_id AND me IS DISTINCT FROM OLD.sender_id THEN
    IF NEW.content IS DISTINCT FROM OLD.content
       OR NEW.media_url IS DISTINCT FROM OLD.media_url
       OR NEW.message_type IS DISTINCT FROM OLD.message_type
       OR NEW.reply_to_id IS DISTINCT FROM OLD.reply_to_id
       OR NEW.edited_at IS DISTINCT FROM OLD.edited_at
       OR NEW.deleted_for_everyone IS DISTINCT FROM OLD.deleted_for_everyone
       OR NEW.deleted_for_sender IS DISTINCT FROM OLD.deleted_for_sender THEN
      RAISE EXCEPTION 'Receivers may only update read state';
    END IF;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS messages_guard_update ON public.messages;
CREATE TRIGGER messages_guard_update
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_message_update();

-- 5. Story views / reactions only for viewers allowed to see the story
DROP POLICY IF EXISTS story_views_insert_own ON public.story_views;
CREATE POLICY story_views_insert_own ON public.story_views
  FOR INSERT TO authenticated
  WITH CHECK (viewer_id = public.current_profile_id()
              AND public.can_view_story(story_id, public.current_profile_id()));

DROP POLICY IF EXISTS story_reactions_insert_own ON public.story_reactions;
CREATE POLICY story_reactions_insert_own ON public.story_reactions
  FOR INSERT TO authenticated
  WITH CHECK (profile_id = public.current_profile_id()
              AND public.can_view_story(story_id, public.current_profile_id()));

-- 6. Prevent group role escalation
CREATE OR REPLACE FUNCTION public.guard_group_member_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE me uuid; is_creator boolean;
BEGIN
  me := public.current_profile_id();
  SELECT EXISTS (SELECT 1 FROM public.groups g WHERE g.id = NEW.group_id AND g.created_by = me)
    INTO is_creator;
  IF NEW.role IS DISTINCT FROM 'member'
     AND NOT (is_creator OR public.is_group_admin(NEW.group_id, me)) THEN
    NEW.role := 'member';
  END IF;
  IF NEW.role NOT IN ('member', 'admin') THEN
    NEW.role := 'member';
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS group_members_guard_role ON public.group_members;
CREATE TRIGGER group_members_guard_role
  BEFORE INSERT ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION public.guard_group_member_role();

CREATE OR REPLACE FUNCTION public.guard_group_member_role_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND NOT public.is_group_admin(NEW.group_id, public.current_profile_id()) THEN
    RAISE EXCEPTION 'Only group admins can change roles';
  END IF;
  IF NEW.role NOT IN ('member', 'admin') THEN
    RAISE EXCEPTION 'Invalid role';
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS group_members_guard_role_update ON public.group_members;
CREATE TRIGGER group_members_guard_role_update
  BEFORE UPDATE ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION public.guard_group_member_role_update();

-- 7. Revoke anon/PUBLIC privileges (defense in depth)
REVOKE ALL ON public.profiles, public.messages, public.message_reactions,
  public.stories, public.story_views, public.story_reactions,
  public.story_excluded_viewers, public.friendships, public.close_friends,
  public.blocked_users, public.groups, public.group_members,
  public.group_messages, public.group_message_reactions, public.call_logs,
  public.auth_attempts, public.recovery_codes FROM anon;

REVOKE ALL ON FUNCTION public.are_friends(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_close_friend(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_story_excluded(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_blocked_between(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_group_admin(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_group_member(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_profile_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_read_media(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_view_story(uuid, uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.are_friends(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_close_friend(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_story_excluded(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_blocked_between(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_group_admin(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_group_member(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_profile_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_read_media(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_view_story(uuid, uuid) TO authenticated, service_role;