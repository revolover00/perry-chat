import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export interface MeLite {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  bio?: string | null;
  equipped_frame?: string | null;
  equipped_nameplate?: string | null;
  status?: string | null;
  status_emoji?: string | null;
}

/** Loads the signed-in user's profile; redirects to /chat (sign-in) when signed out. */
export function useMe() {
  const navigate = useNavigate();
  const [me, setMe] = useState<MeLite | null>(null);
  useEffect(() => {
    let cancel = false;
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) {
        void navigate({ to: "/chat" });
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select(
          "id, full_name, username, avatar_url, bio, equipped_frame, equipped_nameplate, status, status_emoji",
        )
        .eq("auth_user_id", s.session.user.id)
        .maybeSingle();
      if (!cancel) setMe((data as MeLite) ?? null);
    })();
    return () => {
      cancel = true;
    };
  }, [navigate]);
  return me;
}
