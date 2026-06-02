
CREATE TABLE public.call_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  caller_id UUID NOT NULL,
  callee_id UUID NOT NULL,
  kind TEXT NOT NULL DEFAULT 'audio',
  status TEXT NOT NULL DEFAULT 'completed',
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ended_at TIMESTAMP WITH TIME ZONE
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.call_logs TO authenticated;
GRANT ALL ON public.call_logs TO service_role;

ALTER TABLE public.call_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "calls_select_own" ON public.call_logs
FOR SELECT TO authenticated
USING (caller_id = public.current_profile_id() OR callee_id = public.current_profile_id());

CREATE POLICY "calls_insert_own" ON public.call_logs
FOR INSERT TO authenticated
WITH CHECK (caller_id = public.current_profile_id() OR callee_id = public.current_profile_id());

CREATE POLICY "calls_update_own" ON public.call_logs
FOR UPDATE TO authenticated
USING (caller_id = public.current_profile_id() OR callee_id = public.current_profile_id())
WITH CHECK (caller_id = public.current_profile_id() OR callee_id = public.current_profile_id());

CREATE POLICY "calls_delete_own" ON public.call_logs
FOR DELETE TO authenticated
USING (caller_id = public.current_profile_id() OR callee_id = public.current_profile_id());

CREATE INDEX idx_call_logs_caller ON public.call_logs (caller_id, started_at DESC);
CREATE INDEX idx_call_logs_callee ON public.call_logs (callee_id, started_at DESC);

ALTER PUBLICATION supabase_realtime ADD TABLE public.call_logs;
