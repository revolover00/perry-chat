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
        AND (m.media_url LIKE '%' || _path OR m.content LIKE '%' || _path)
    )
    OR EXISTS (
      SELECT 1 FROM public.group_messages gm
      JOIN public.group_members me ON me.group_id = gm.group_id
      JOIN public.profiles p ON p.id = me.profile_id
      WHERE p.auth_user_id = auth.uid()
        AND (gm.media_url LIKE '%' || _path OR gm.content LIKE '%' || _path)
    )
    OR EXISTS (
      SELECT 1 FROM public.stories s
      WHERE s.media_url LIKE '%' || _path AND s.expires_at > now()
    )
    OR EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.avatar_url LIKE '%' || _path)
    OR EXISTS (SELECT 1 FROM public.groups g WHERE g.avatar_url LIKE '%' || _path)
$$;

REVOKE EXECUTE ON FUNCTION public.can_read_media(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.can_read_media(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.can_read_media(text) TO authenticated;

DROP POLICY IF EXISTS chat_media_auth_read ON storage.objects;
CREATE POLICY chat_media_participant_read ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'chat-media' AND public.can_read_media(name));