import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/** Live "typing…" signal between two people over a private broadcast channel. */
export function useTyping(meId: string | null | undefined, peerId: string | null | undefined) {
  const [peerTyping, setPeerTyping] = useState(false);
  const chRef = useRef<RealtimeChannel | null>(null);
  const lastSent = useRef(0);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setPeerTyping(false);
    if (!meId || !peerId) return;
    const name = `typing-${[meId, peerId].sort().join("_")}`;
    const ch = supabase.channel(name, { config: { broadcast: { self: false } } });
    ch.on("broadcast", { event: "typing" }, ({ payload }) => {
      if (payload?.from !== peerId) return;
      setPeerTyping(!!payload.on);
      if (clearTimer.current) clearTimeout(clearTimer.current);
      if (payload.on) clearTimer.current = setTimeout(() => setPeerTyping(false), 4000);
    }).subscribe();
    chRef.current = ch;
    return () => {
      if (clearTimer.current) clearTimeout(clearTimer.current);
      chRef.current = null;
      supabase.removeChannel(ch);
    };
  }, [meId, peerId]);

  const notify = useCallback(
    (on: boolean) => {
      const ch = chRef.current;
      if (!ch || !meId) return;
      const now = Date.now();
      if (on && now - lastSent.current < 2000) return;
      lastSent.current = on ? now : 0;
      void ch.send({ type: "broadcast", event: "typing", payload: { from: meId, on } });
    },
    [meId],
  );

  return { peerTyping, notify };
}
