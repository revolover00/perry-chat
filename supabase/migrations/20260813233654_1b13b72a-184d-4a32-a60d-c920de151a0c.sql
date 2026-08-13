-- 1) friendships
CREATE TABLE public.friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CONSTRAINT friendships_status_chk CHECK (status IN ('pending','accepted')),
  CONSTRAINT friendships_not_self CHECK (requester_id <> addressee_id)
);
CREATE UNIQUE INDEX friendships_pair_uidx ON public.friendships
  (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));
CREATE INDEX friendships_addressee_idx ON public.friendships (addressee_id, status);
CREATE INDEX friendships_requester_idx ON public.friendships (requester_id, status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.friendships TO authenticated;
GRANT ALL ON public.friendships TO service_role;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;

CREATE POLICY friendships_select_involved ON public.friendships FOR SELECT TO authenticated
  USING (requester_id = public.current_profile_id() OR addressee_id = public.current_profile_id());
CREATE POLICY friendships_insert_own ON public.friendships FOR INSERT TO authenticated
  WITH CHECK (requester_id = public.current_profile_id()
              AND status = 'pending'
              AND NOT public.is_blocked_between(requester_id, addressee_id));
CREATE POLICY friendships_update_addressee ON public.friendships FOR UPDATE TO authenticated
  USING (addressee_id = public.current_profile_id())
  WITH CHECK (addressee_id = public.current_profile_id());
CREATE POLICY friendships_delete_involved ON public.friendships FOR DELETE TO authenticated
  USING (requester_id = public.current_profile_id() OR addressee_id = public.current_profile_id());

-- 2) are_friends helper
CREATE OR REPLACE FUNCTION public.are_friends(a uuid, b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.friendships f
    WHERE f.status = 'accepted'
      AND ((f.requester_id = a AND f.addressee_id = b)
        OR (f.requester_id = b AND f.addressee_id = a))
  );
$$;

-- 3) close friends
CREATE TABLE public.close_friends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  friend_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, friend_id)
);
GRANT SELECT, INSERT, DELETE ON public.close_friends TO authenticated;
GRANT ALL ON public.close_friends TO service_role;
ALTER TABLE public.close_friends ENABLE ROW LEVEL SECURITY;
CREATE POLICY close_friends_select_involved ON public.close_friends FOR SELECT TO authenticated
  USING (owner_id = public.current_profile_id() OR friend_id = public.current_profile_id());
CREATE POLICY close_friends_insert_own ON public.close_friends FOR INSERT TO authenticated
  WITH CHECK (owner_id = public.current_profile_id());
CREATE POLICY close_friends_delete_own ON public.close_friends FOR DELETE TO authenticated
  USING (owner_id = public.current_profile_id());

CREATE OR REPLACE FUNCTION public.is_close_friend(_owner uuid, _viewer uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.close_friends
                 WHERE owner_id = _owner AND friend_id = _viewer);
$$;

-- 4) stories audience
ALTER TABLE public.stories ADD COLUMN audience text NOT NULL DEFAULT 'friends';
ALTER TABLE public.stories ADD CONSTRAINT stories_audience_chk
  CHECK (audience IN ('public','friends','friends_except','close'));

CREATE TABLE public.story_excluded_viewers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id uuid NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (story_id, profile_id)
);
GRANT SELECT, INSERT, DELETE ON public.story_excluded_viewers TO authenticated;
GRANT ALL ON public.story_excluded_viewers TO service_role;
ALTER TABLE public.story_excluded_viewers ENABLE ROW LEVEL SECURITY;
CREATE POLICY sev_select_owner ON public.story_excluded_viewers FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stories s
                 WHERE s.id = story_id AND s.profile_id = public.current_profile_id()));
CREATE POLICY sev_insert_owner ON public.story_excluded_viewers FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.stories s
                      WHERE s.id = story_id AND s.profile_id = public.current_profile_id()));
CREATE POLICY sev_delete_owner ON public.story_excluded_viewers FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stories s
                 WHERE s.id = story_id AND s.profile_id = public.current_profile_id()));

CREATE OR REPLACE FUNCTION public.is_story_excluded(_story uuid, _viewer uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.story_excluded_viewers
                 WHERE story_id = _story AND profile_id = _viewer);
$$;

DROP POLICY stories_select_active ON public.stories;
CREATE POLICY stories_select_visible ON public.stories FOR SELECT TO authenticated
  USING (
    expires_at > now()
    AND NOT public.is_blocked_between(profile_id, public.current_profile_id())
    AND (
      profile_id = public.current_profile_id()
      OR audience = 'public'
      OR (
        public.are_friends(profile_id, public.current_profile_id())
        AND (
          audience = 'friends'
          OR (audience = 'friends_except' AND NOT public.is_story_excluded(id, public.current_profile_id()))
          OR (audience = 'close' AND public.is_close_friend(profile_id, public.current_profile_id()))
        )
      )
    )
  );

-- 5) messages require friendship to send
DROP POLICY messages_insert_own ON public.messages;
CREATE POLICY messages_insert_friends ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = public.current_profile_id()
    AND NOT public.is_blocked_between(sender_id, receiver_id)
    AND public.are_friends(sender_id, receiver_id)
  );

-- 6) group settings + profile privacy
ALTER TABLE public.groups ADD COLUMN who_can_send text NOT NULL DEFAULT 'all';
ALTER TABLE public.groups ADD CONSTRAINT groups_who_can_send_chk CHECK (who_can_send IN ('all','admins'));
ALTER TABLE public.groups ADD COLUMN who_can_add text NOT NULL DEFAULT 'all';
ALTER TABLE public.groups ADD CONSTRAINT groups_who_can_add_chk CHECK (who_can_add IN ('all','admins'));
ALTER TABLE public.profiles ADD COLUMN allow_group_add text NOT NULL DEFAULT 'friends';
ALTER TABLE public.profiles ADD CONSTRAINT profiles_allow_group_add_chk CHECK (allow_group_add IN ('anyone','friends'));

DROP POLICY group_messages_insert_member ON public.group_messages;
CREATE POLICY group_messages_insert_member ON public.group_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = public.current_profile_id()
    AND public.is_group_member(group_id, public.current_profile_id())
    AND (
      public.is_group_admin(group_id, public.current_profile_id())
      OR EXISTS (SELECT 1 FROM public.groups g WHERE g.id = group_id AND g.who_can_send = 'all')
    )
  );

DROP POLICY group_members_insert_admin_or_creator ON public.group_members;
CREATE POLICY group_members_insert_allowed ON public.group_members FOR INSERT TO authenticated
  WITH CHECK (
    (
      public.is_group_admin(group_id, public.current_profile_id())
      OR EXISTS (SELECT 1 FROM public.groups g
                 WHERE g.id = group_id AND g.created_by = public.current_profile_id())
      OR (
        public.is_group_member(group_id, public.current_profile_id())
        AND EXISTS (SELECT 1 FROM public.groups g WHERE g.id = group_id AND g.who_can_add = 'all')
      )
    )
    AND (
      profile_id = public.current_profile_id()
      OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = profile_id
          AND (p.allow_group_add = 'anyone'
               OR public.are_friends(p.id, public.current_profile_id()))
      )
    )
  );

-- 7) blocking removes friendship
CREATE OR REPLACE FUNCTION public.drop_friendship_on_block()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  DELETE FROM public.friendships f
  WHERE (f.requester_id = NEW.blocker_id AND f.addressee_id = NEW.blocked_id)
     OR (f.requester_id = NEW.blocked_id AND f.addressee_id = NEW.blocker_id);
  DELETE FROM public.close_friends c
  WHERE (c.owner_id = NEW.blocker_id AND c.friend_id = NEW.blocked_id)
     OR (c.owner_id = NEW.blocked_id AND c.friend_id = NEW.blocker_id);
  RETURN NEW;
END; $$;

CREATE TRIGGER blocked_users_drop_friendship
AFTER INSERT ON public.blocked_users
FOR EACH ROW EXECUTE FUNCTION public.drop_friendship_on_block();

ALTER TABLE public.friendships REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.friendships;