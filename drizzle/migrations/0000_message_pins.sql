CREATE TABLE public.message_pins (
  message_id uuid PRIMARY KEY REFERENCES public.messages(id) ON DELETE CASCADE,
  pair_key text NOT NULL,
  pinned_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX message_pins_pair_idx ON public.message_pins(pair_key);
GRANT SELECT, INSERT, DELETE ON public.message_pins TO authenticated;
GRANT ALL ON public.message_pins TO service_role;
ALTER TABLE public.message_pins ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.message_pin_prepare()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s uuid; r uuid; me uuid;
BEGIN
  me := public.current_profile_id();
  SELECT sender_id, receiver_id INTO s, r FROM public.messages WHERE id = NEW.message_id;
  IF s IS NULL OR me IS NULL OR (me <> s AND me <> r) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  NEW.pinned_by := me;
  NEW.pair_key := LEAST(s::text, r::text) || ':' || GREATEST(s::text, r::text);
  IF (SELECT count(*) FROM public.message_pins WHERE pair_key = NEW.pair_key) >= 3 THEN
    RAISE EXCEPTION 'pin_limit';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.message_pin_prepare() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER message_pins_prepare BEFORE INSERT ON public.message_pins
FOR EACH ROW EXECUTE FUNCTION public.message_pin_prepare();

CREATE POLICY "participants read pins" ON public.message_pins FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id
  AND public.current_profile_id() IN (m.sender_id, m.receiver_id)));
CREATE POLICY "participants pin" ON public.message_pins FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id
  AND public.current_profile_id() IN (m.sender_id, m.receiver_id)));
CREATE POLICY "participants unpin" ON public.message_pins FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id
  AND public.current_profile_id() IN (m.sender_id, m.receiver_id)));
ALTER PUBLICATION supabase_realtime ADD TABLE public.message_pins;