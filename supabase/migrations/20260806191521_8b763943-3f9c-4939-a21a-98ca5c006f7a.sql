-- 1. Storage: private reads
DROP POLICY IF EXISTS chat_media_public_read ON storage.objects;
CREATE POLICY chat_media_auth_read ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'chat-media');

-- 2. Lock down internal functions from anonymous callers
REVOKE ALL ON FUNCTION public.current_profile_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_blocked_between(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_group_member(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_group_admin(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_profile_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_blocked_between(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_group_member(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_group_admin(uuid, uuid) TO authenticated, service_role;

-- 3. Profiles: hide blocked relationships
DROP POLICY IF EXISTS profiles_select_all_authenticated ON public.profiles;
CREATE POLICY profiles_select_visible ON public.profiles
  FOR SELECT TO authenticated
  USING (
    auth_user_id = auth.uid()
    OR NOT public.is_blocked_between(id, public.current_profile_id())
  );

-- 4. Abuse limits
CREATE OR REPLACE FUNCTION public.enforce_message_limits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF length(COALESCE(NEW.content, '')) > 4000 THEN
    RAISE EXCEPTION 'Message too long';
  END IF;
  SELECT count(*) INTO n FROM public.messages
   WHERE sender_id = NEW.sender_id AND created_at > now() - interval '1 minute';
  IF n >= 30 THEN
    RAISE EXCEPTION 'Rate limit exceeded: too many messages';
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS messages_limits ON public.messages;
CREATE TRIGGER messages_limits BEFORE INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.enforce_message_limits();

CREATE OR REPLACE FUNCTION public.enforce_group_message_limits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF length(COALESCE(NEW.content, '')) > 4000 THEN
    RAISE EXCEPTION 'Message too long';
  END IF;
  SELECT count(*) INTO n FROM public.group_messages
   WHERE sender_id = NEW.sender_id AND created_at > now() - interval '1 minute';
  IF n >= 30 THEN
    RAISE EXCEPTION 'Rate limit exceeded: too many messages';
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS group_messages_limits ON public.group_messages;
CREATE TRIGGER group_messages_limits BEFORE INSERT ON public.group_messages
FOR EACH ROW EXECUTE FUNCTION public.enforce_group_message_limits();

CREATE OR REPLACE FUNCTION public.enforce_story_limits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF length(COALESCE(NEW.caption, '')) > 500 OR length(COALESCE(NEW.text_content, '')) > 500 THEN
    RAISE EXCEPTION 'Story text too long';
  END IF;
  SELECT count(*) INTO n FROM public.stories
   WHERE profile_id = NEW.profile_id AND created_at > now() - interval '1 hour';
  IF n >= 10 THEN
    RAISE EXCEPTION 'Rate limit exceeded: too many stories';
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS stories_limits ON public.stories;
CREATE TRIGGER stories_limits BEFORE INSERT ON public.stories
FOR EACH ROW EXECUTE FUNCTION public.enforce_story_limits();

-- 5. Login attempt tracking (server-only)
CREATE TABLE public.auth_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier text NOT NULL,
  success boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_attempts_identifier_idx ON public.auth_attempts (identifier, created_at DESC);
GRANT ALL ON public.auth_attempts TO service_role;
ALTER TABLE public.auth_attempts ENABLE ROW LEVEL SECURITY;

-- 6. Recovery codes (hashed, server-only)
CREATE TABLE public.recovery_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL,
  code_hash text NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX recovery_codes_user_idx ON public.recovery_codes (auth_user_id);
GRANT ALL ON public.recovery_codes TO service_role;
ALTER TABLE public.recovery_codes ENABLE ROW LEVEL SECURITY;