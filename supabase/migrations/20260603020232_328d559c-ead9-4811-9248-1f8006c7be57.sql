
-- 1) STORY REACTIONS (heart on stories)
CREATE TABLE public.story_reactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  story_id UUID NOT NULL,
  profile_id UUID NOT NULL,
  emoji TEXT NOT NULL DEFAULT '❤️',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (story_id, profile_id, emoji)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.story_reactions TO authenticated;
GRANT ALL ON public.story_reactions TO service_role;
ALTER TABLE public.story_reactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "story_reactions_insert_own" ON public.story_reactions
  FOR INSERT TO authenticated
  WITH CHECK (profile_id = public.current_profile_id());

CREATE POLICY "story_reactions_delete_own" ON public.story_reactions
  FOR DELETE TO authenticated
  USING (profile_id = public.current_profile_id());

-- Reactor sees own reactions; story owner sees all reactions on their stories
CREATE POLICY "story_reactions_select" ON public.story_reactions
  FOR SELECT TO authenticated
  USING (
    profile_id = public.current_profile_id()
    OR EXISTS (SELECT 1 FROM public.stories s
               WHERE s.id = story_reactions.story_id
                 AND s.profile_id = public.current_profile_id())
  );

-- 2) BLOCKED USERS
CREATE TABLE public.blocked_users (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  blocker_id UUID NOT NULL,
  blocked_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (blocker_id, blocked_id)
);
GRANT SELECT, INSERT, DELETE ON public.blocked_users TO authenticated;
GRANT ALL ON public.blocked_users TO service_role;
ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "blocks_select_involved" ON public.blocked_users
  FOR SELECT TO authenticated
  USING (blocker_id = public.current_profile_id() OR blocked_id = public.current_profile_id());

CREATE POLICY "blocks_insert_own" ON public.blocked_users
  FOR INSERT TO authenticated
  WITH CHECK (blocker_id = public.current_profile_id());

CREATE POLICY "blocks_delete_own" ON public.blocked_users
  FOR DELETE TO authenticated
  USING (blocker_id = public.current_profile_id());

-- Helper to detect any block in either direction
CREATE OR REPLACE FUNCTION public.is_blocked_between(a uuid, b uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.blocked_users
    WHERE (blocker_id = a AND blocked_id = b) OR (blocker_id = b AND blocked_id = a)
  );
$$;

-- Block messaging between blocked users at DB layer
DROP POLICY IF EXISTS messages_insert_own ON public.messages;
CREATE POLICY "messages_insert_own" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = public.current_profile_id()
    AND NOT public.is_blocked_between(sender_id, receiver_id)
  );

-- 3) GROUPS
CREATE TABLE public.groups (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  avatar_url TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.groups TO authenticated;
GRANT ALL ON public.groups TO service_role;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.group_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, profile_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.group_members TO authenticated;
GRANT ALL ON public.group_members TO service_role;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

-- Helper functions to avoid recursive RLS
CREATE OR REPLACE FUNCTION public.is_group_member(_group_id uuid, _profile_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.group_members
                 WHERE group_id = _group_id AND profile_id = _profile_id);
$$;

CREATE OR REPLACE FUNCTION public.is_group_admin(_group_id uuid, _profile_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.group_members
                 WHERE group_id = _group_id AND profile_id = _profile_id AND role = 'admin');
$$;

-- Groups policies
CREATE POLICY "groups_select_member" ON public.groups
  FOR SELECT TO authenticated
  USING (public.is_group_member(id, public.current_profile_id()));

CREATE POLICY "groups_insert_self" ON public.groups
  FOR INSERT TO authenticated
  WITH CHECK (created_by = public.current_profile_id());

CREATE POLICY "groups_update_admin" ON public.groups
  FOR UPDATE TO authenticated
  USING (public.is_group_admin(id, public.current_profile_id()))
  WITH CHECK (public.is_group_admin(id, public.current_profile_id()));

CREATE POLICY "groups_delete_admin" ON public.groups
  FOR DELETE TO authenticated
  USING (public.is_group_admin(id, public.current_profile_id()));

-- Group members policies
CREATE POLICY "group_members_select_member" ON public.group_members
  FOR SELECT TO authenticated
  USING (public.is_group_member(group_id, public.current_profile_id()));

-- Allow creator to seed first members (incl. self as admin) and admins to add more.
CREATE POLICY "group_members_insert_admin_or_creator" ON public.group_members
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_group_admin(group_id, public.current_profile_id())
    OR EXISTS (SELECT 1 FROM public.groups g
               WHERE g.id = group_id AND g.created_by = public.current_profile_id())
  );

-- Admins can promote/demote; members can update only their own row (e.g. leave handled via delete)
CREATE POLICY "group_members_update_admin" ON public.group_members
  FOR UPDATE TO authenticated
  USING (public.is_group_admin(group_id, public.current_profile_id()))
  WITH CHECK (public.is_group_admin(group_id, public.current_profile_id()));

-- Members can leave (delete own); admins can remove any
CREATE POLICY "group_members_delete_admin_or_self" ON public.group_members
  FOR DELETE TO authenticated
  USING (
    profile_id = public.current_profile_id()
    OR public.is_group_admin(group_id, public.current_profile_id())
  );

-- 4) GROUP MESSAGES
CREATE TABLE public.group_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  message_type TEXT NOT NULL DEFAULT 'text',
  media_url TEXT,
  reply_to_id UUID,
  edited_at TIMESTAMPTZ,
  deleted_for_everyone BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.group_messages TO authenticated;
GRANT ALL ON public.group_messages TO service_role;
ALTER TABLE public.group_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "group_messages_select_member" ON public.group_messages
  FOR SELECT TO authenticated
  USING (public.is_group_member(group_id, public.current_profile_id()));

CREATE POLICY "group_messages_insert_member" ON public.group_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = public.current_profile_id()
    AND public.is_group_member(group_id, public.current_profile_id())
  );

CREATE POLICY "group_messages_update_sender" ON public.group_messages
  FOR UPDATE TO authenticated
  USING (sender_id = public.current_profile_id())
  WITH CHECK (sender_id = public.current_profile_id());

CREATE POLICY "group_messages_delete_sender_or_admin" ON public.group_messages
  FOR DELETE TO authenticated
  USING (
    sender_id = public.current_profile_id()
    OR public.is_group_admin(group_id, public.current_profile_id())
  );

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.story_reactions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.blocked_users;
ALTER PUBLICATION supabase_realtime ADD TABLE public.groups;
ALTER PUBLICATION supabase_realtime ADD TABLE public.group_members;
ALTER PUBLICATION supabase_realtime ADD TABLE public.group_messages;
