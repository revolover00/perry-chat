import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { usePerry } from "@/lib/perry-context";
import { useFriends } from "@/lib/friends";
import { SettingsPanel } from "./SettingsPanel";
import { CallLogSheet } from "./CallLogSheet";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";

interface Lite {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  bio?: string | null;
  allow_group_add?: string;
  preferred_language?: string;
  last_seen_visibility?: string;
  read_receipts_enabled?: boolean;
  friend_request_policy?: string;
  username_changed_at?: string | null;
  status?: string | null;
  status_emoji?: string | null;
}

export function SettingsPage() {
  const { t, dir, lang } = usePerry();
  const navigate = useNavigate();
  const [me, setMe] = useState<Lite | null>(null);
  const [peers, setPeers] = useState<Record<string, Lite>>({});
  const [ready, setReady] = useState(false);
  const [callLogOpen, setCallLogOpen] = useState(false);
  const friends = useFriends(me?.id ?? null, t as any);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        void navigate({ to: "/chat" });
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select(
          "id, full_name, username, avatar_url, bio, allow_group_add, preferred_language, last_seen_visibility, read_receipts_enabled, friend_request_policy, username_changed_at, status, status_emoji, coins, owned_items, equipped_frame, nitro_until",
        )
        .eq("auth_user_id", sess.session.user.id)
        .maybeSingle();
      const { data: all } = await supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url");
      if (cancelled) return;
      setMe((profile as Lite) ?? null);
      const map: Record<string, Lite> = {};
      ((all ?? []) as Lite[]).forEach((p) => {
        map[p.id] = p;
      });
      setPeers(map);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  if (!ready || !me) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const BackIcon = dir === "rtl" ? ArrowRight : ArrowLeft;

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-2xl flex-col bg-background text-foreground">
      <header className="flex items-center gap-3 border-b border-border px-3 py-3">
        <Link
          to="/chat"
          aria-label={t("back")}
          className="grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-accent"
        >
          <BackIcon className="h-5 w-5" />
        </Link>
        <h1 className="text-base font-semibold">{t("settings")}</h1>
      </header>

      <div className="scrollbar-thin flex-1 overflow-y-auto">
        <SettingsPanel
          me={me}
          peers={peers}
          friends={friends}
          onEditProfile={() => void navigate({ to: "/profile/$userId", params: { userId: me.id } })}
          onOpenCallLog={() => setCallLogOpen(true)}
          onOpenProfile={(pid) =>
            void navigate({ to: "/profile/$userId", params: { userId: pid } })
          }
          onSignOut={async () => {
            await supabase.auth.signOut();
            void navigate({ to: "/chat" });
          }}
        />
      </div>

      <CallLogSheet
        open={callLogOpen}
        onOpenChange={setCallLogOpen}
        me={me as any}
        lang={lang}
        t={t as any}
      />
    </div>
  );
}
