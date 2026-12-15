import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PerryAvatar } from "./Avatar";
import { formatLastSeen } from "@/lib/media-helpers";
import { Bell, CheckCheck } from "lucide-react";
import { playNotificationSound } from "@/lib/sounds";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Actor {
  full_name: string;
  username: string;
  avatar_url: string | null;
}

interface Notif {
  id: string;
  type: string;
  actor_id: string | null;
  entity_id: string | null;
  read_at: string | null;
  created_at: string;
  actor: Actor | null;
}

interface Props {
  meId: string;
  t: (k: any) => string;
  lang: "en" | "ar";
  onOpenFriends: () => void;
}

function textFor(n: Notif, t: (k: any) => string): string {
  const name = n.actor?.full_name ?? t("someone");
  if (n.type === "friend_request") return `${name} ${t("notifFriendRequest")}`;
  if (n.type === "friend_accept") return `${name} ${t("notifFriendAccept")}`;
  if (n.type === "group_invite") return `${name} ${t("notifGroupInvite")}`;
  return name;
}

export function NotificationsBell({ meId, t, lang, onOpenFriends }: Props) {
  const [items, setItems] = useState<Notif[]>([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const unread = items.filter((n) => !n.read_at).length;

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("notifications")
      .select(
        "id, type, actor_id, entity_id, read_at, created_at, actor:actor_id(full_name, username, avatar_url)",
      )
      .eq("profile_id", meId)
      .order("created_at", { ascending: false })
      .limit(30);
    if (data) setItems((data as unknown as Notif[]) ?? []);
  }, [meId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Live badge: prepend on INSERT for me.
  useEffect(() => {
    const ch = supabase
      .channel(`notifications-${meId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `profile_id=eq.${meId}`,
        },
        (payload) => {
          const row = payload.new as Notif;
          try {
            playNotificationSound();
          } catch {
            /* swallow */
          }
          void supabase
            .from("profiles")
            .select("full_name, username, avatar_url")
            .eq("id", row.actor_id ?? "")
            .maybeSingle()
            .then(({ data: actor }) => {
              setItems((prev) =>
                [{ ...row, actor: (actor as Actor | null) ?? null }, ...prev].slice(0, 30),
              );
            });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [meId]);

  // Outside click closes the panel.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  async function markRead(id: string) {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)),
    );
    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id)
      .eq("profile_id", meId);
  }

  async function markAll() {
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: now })));
    await supabase
      .from("notifications")
      .update({ read_at: now })
      .eq("profile_id", meId)
      .is("read_at", null);
  }

  function openItem(n: Notif) {
    if (!n.read_at) void markRead(n.id);
    if (n.type === "friend_request" || n.type === "friend_accept") onOpenFriends();
    setOpen(false);
  }

  return (
    <div ref={wrapRef} className="relative">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen((o) => !o)}
        aria-label={t("notifications")}
        aria-expanded={open}
        className="relative rounded-full"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span
            className={cn(
              "absolute -end-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold leading-4 text-primary-foreground",
            )}
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Button>

      {open && (
        <div
          role="menu"
          aria-label={t("notifications")}
          className="absolute end-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <span className="text-sm font-semibold">{t("notifications")}</span>
            {unread > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => void markAll()}
              >
                <CheckCheck className="h-3.5 w-3.5" />
                {t("markAllRead")}
              </Button>
            )}
          </div>
          <div className="scrollbar-thin max-h-80 overflow-y-auto">
            {items.length === 0 && (
              <div className="px-3 py-8 text-center text-sm text-muted-foreground">
                {t("noNotifications")}
              </div>
            )}
            {items.map((n) => (
              <button
                key={n.id}
                type="button"
                role="menuitem"
                onClick={() => openItem(n)}
                className={cn(
                  "flex w-full items-start gap-2.5 px-3 py-2.5 text-start transition-colors hover:bg-accent",
                  !n.read_at && "bg-accent/40",
                )}
              >
                <PerryAvatar
                  name={n.actor?.full_name ?? "?"}
                  avatarUrl={n.actor?.avatar_url ?? null}
                  size="sm"
                />
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-sm leading-snug", !n.read_at && "font-medium")}>
                    {textFor(n, t)}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {formatLastSeen(n.created_at, lang)}
                  </span>
                </span>
                {!n.read_at && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
