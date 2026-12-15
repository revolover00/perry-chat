import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PerryAvatar } from "./Avatar";
import { Button } from "@/components/ui/button";
import { Check, X, UserMinus, Star, MessageCircle } from "lucide-react";
import type { UseFriends } from "@/lib/friends";
import { cn } from "@/lib/utils";

interface Lite {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  equipped_frame?: string | null;
  status?: string | null;
  status_emoji?: string | null;
}

interface Props {
  meId: string;
  friends: UseFriends;
  onOpenChat: (pid: string) => void;
  onOpenProfile: (pid: string) => void;
  t: (k: any) => string;
}

export function FriendsPanel({ meId, friends, onOpenChat, onOpenProfile, t }: Props) {
  const [profiles, setProfiles] = useState<Record<string, Lite>>({});
  const {
    incoming,
    outgoing,
    friendIds,
    closeFriends,
    acceptRequest,
    removeFriendship,
    removeFriendByProfile,
    toggleCloseFriend,
  } = friends;

  useEffect(() => {
    const ids = new Set<string>([
      ...Array.from(friendIds),
      ...incoming.map((r) => r.requester_id),
      ...outgoing.map((r) => r.addressee_id),
    ]);
    const missing = Array.from(ids).filter((id) => id && id !== meId && !profiles[id]);
    if (!missing.length) return;
    let mounted = true;
    void (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url, equipped_frame, status, status_emoji")
        .in("id", missing);
      if (!mounted || !data) return;
      setProfiles((prev) => {
        const next = { ...prev };
        (data as Lite[]).forEach((p) => (next[p.id] = p));
        return next;
      });
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friendIds, incoming, outgoing, meId]);

  function Row({
    pid,
    note,
    children,
  }: {
    pid: string;
    note?: string | null;
    children: React.ReactNode;
  }) {
    const p = profiles[pid];
    if (!p) return null;
    return (
      <li className="rounded-xl px-2.5 py-2">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onOpenProfile(pid)}
            aria-label={`${p.full_name} @${p.username}`}
            className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <PerryAvatar
              name={p.full_name}
              avatarUrl={p.avatar_url}
              size="sm"
              frame={p.equipped_frame}
            />
          </button>
          <button
            onClick={() => onOpenProfile(pid)}
            className="min-w-0 flex-1 rounded-lg text-start focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <div className="truncate text-sm font-semibold">{p.full_name}</div>
            {p.status || p.status_emoji ? (
              <div className="truncate text-[11px] font-medium text-primary/90">
                {p.status_emoji} {p.status}
              </div>
            ) : (
              <div className="truncate text-xs text-muted-foreground">@{p.username}</div>
            )}
          </button>
          <div className="flex shrink-0 items-center gap-1">{children}</div>
        </div>
        {note && (
          <div className="ms-11 mt-1 rounded-xl bg-muted px-3 py-1.5 text-xs text-foreground/80">
            {note}
          </div>
        )}
      </li>
    );
  }

  const hasRequests = incoming.length + outgoing.length > 0;

  return (
    <div className="px-2 pb-6 pt-2">
      <h2 className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {t("friendRequests")}
      </h2>
      <p className="sr-only" role="status" aria-live="polite">
        {`${t("incomingRequests")}: ${incoming.length} — ${t("sentRequests")}: ${outgoing.length}`}
      </p>
      {!hasRequests && (
        <div className="px-2 py-4 text-sm text-muted-foreground">{t("noRequests")}</div>
      )}

      {incoming.length > 0 && (
        <>
          <div className="px-2 pt-2 text-[11px] text-muted-foreground">{t("incomingRequests")}</div>
          <ul>
            {incoming.map((r) => (
              <Row key={r.id} pid={r.requester_id} note={r.request_message ?? null}>
                <Button
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => void acceptRequest(r.id)}
                  aria-label={`${t("accept")} — ${profiles[r.requester_id]?.full_name ?? ""}`}
                >
                  <Check className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 rounded-full text-destructive"
                  onClick={() => void removeFriendship(r.id, t("requestDeclined"))}
                  aria-label={`${t("decline")} — ${profiles[r.requester_id]?.full_name ?? ""}`}
                >
                  <X className="h-4 w-4" />
                </Button>
              </Row>
            ))}
          </ul>
        </>
      )}

      {outgoing.length > 0 && (
        <>
          <div className="px-2 pt-3 text-[11px] text-muted-foreground">{t("sentRequests")}</div>
          <ul>
            {outgoing.map((r) => (
              <Row key={r.id} pid={r.addressee_id} note={r.request_message ?? null}>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 rounded-full"
                  onClick={() => void removeFriendship(r.id, t("requestCanceled"))}
                  aria-label={`${t("cancelRequest")} — ${profiles[r.addressee_id]?.full_name ?? ""}`}
                >
                  {t("cancelRequest")}
                </Button>
              </Row>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-4 px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {t("friends")} ({friendIds.size})
      </h2>
      {friendIds.size === 0 ? (
        <div className="px-2 py-4 text-sm text-muted-foreground">{t("noFriends")}</div>
      ) : (
        <ul>
          {Array.from(friendIds).map((pid) => (
            <Row key={pid} pid={pid}>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 rounded-full"
                onClick={() => onOpenChat(pid)}
                aria-label={t("chats")}
              >
                <MessageCircle className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 rounded-full"
                title={closeFriends.has(pid) ? t("removeCloseFriend") : t("addCloseFriend")}
                onClick={() => void toggleCloseFriend(pid)}
                aria-label={t("closeFriends")}
              >
                <Star
                  className={cn(
                    "h-4 w-4",
                    closeFriends.has(pid) &&
                      "fill-[oklch(0.75_0.18_145)] text-[oklch(0.75_0.18_145)]",
                  )}
                />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 rounded-full text-destructive"
                onClick={() => void removeFriendByProfile(pid)}
                aria-label={t("removeFriend")}
              >
                <UserMinus className="h-4 w-4" />
              </Button>
            </Row>
          ))}
        </ul>
      )}
    </div>
  );
}
