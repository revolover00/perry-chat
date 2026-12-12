CREATE OR REPLACE FUNCTION public.are_friends(a uuid, b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.friendships f
    WHERE f.status = 'accepted'
      AND (a = public.current_profile_id() OR b = public.current_profile_id())
      AND ((f.requester_id = a AND f.addressee_id = b)
        OR (f.requester_id = b AND f.addressee_id = a))
  );
$$;

CREATE OR REPLACE FUNCTION public.is_blocked_between(a uuid, b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.blocked_users
    WHERE (a = public.current_profile_id() OR b = public.current_profile_id())
      AND ((blocker_id = a AND blocked_id = b)
        OR (blocker_id = b AND blocked_id = a))
  );
$$;

CREATE OR REPLACE FUNCTION public.is_close_friend(_owner uuid, _viewer uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _viewer = public.current_profile_id()
    AND EXISTS (
      SELECT 1
      FROM public.close_friends
      WHERE owner_id = _owner AND friend_id = _viewer
    );
$$;

CREATE OR REPLACE FUNCTION public.is_story_excluded(_story uuid, _viewer uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _viewer = public.current_profile_id()
    AND EXISTS (
      SELECT 1
      FROM public.story_excluded_viewers
      WHERE story_id = _story AND profile_id = _viewer
    );
$$;

CREATE OR REPLACE FUNCTION public.can_view_story(_story_id uuid, _viewer uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.stories s
    WHERE s.id = _story_id
      AND _viewer = public.current_profile_id()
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

CREATE OR REPLACE FUNCTION public.is_group_admin(_group_id uuid, _profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _profile_id = public.current_profile_id()
    AND EXISTS (
      SELECT 1
      FROM public.group_members
      WHERE group_id = _group_id AND profile_id = _profile_id AND role = 'admin'
    );
$$;

CREATE OR REPLACE FUNCTION public.is_group_member(_group_id uuid, _profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _profile_id = public.current_profile_id()
    AND EXISTS (
      SELECT 1
      FROM public.group_members
      WHERE group_id = _group_id AND profile_id = _profile_id
    );
$$;

CREATE OR REPLACE FUNCTION public.guard_friendship_acceptance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.current_profile_id() IS DISTINCT FROM OLD.addressee_id THEN
    RAISE EXCEPTION 'Only the request recipient can accept this request';
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.requester_id IS DISTINCT FROM OLD.requester_id
     OR NEW.addressee_id IS DISTINCT FROM OLD.addressee_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Friend request participants cannot be changed';
  END IF;

  IF OLD.status <> 'pending' OR NEW.status <> 'accepted' THEN
    RAISE EXCEPTION 'Only pending requests can be accepted';
  END IF;

  NEW.responded_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS friendships_guard_acceptance ON public.friendships;
CREATE TRIGGER friendships_guard_acceptance
  BEFORE UPDATE ON public.friendships
  FOR EACH ROW EXECUTE FUNCTION public.guard_friendship_acceptance();

DROP POLICY IF EXISTS friendships_update_addressee ON public.friendships;
CREATE POLICY friendships_update_addressee ON public.friendships
  FOR UPDATE TO authenticated
  USING (addressee_id = public.current_profile_id() AND status = 'pending')
  WITH CHECK (addressee_id = public.current_profile_id() AND status = 'accepted');