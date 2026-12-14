import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface FriendshipRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: string;
  created_at: string;
  responded_at: string | null;
  request_message?: string | null;
}

export type FriendStatus = "none" | "friends" | "outgoing" | "incoming";

type Translate = (k: any) => string;
const fallbackT: Translate = (k) => String(k);

export function useFriends(meId: string | null, t: Translate = fallbackT) {
  const [rows, setRows] = useState<FriendshipRow[]>([]);
  const [closeFriends, setCloseFriends] = useState<Set<string>>(() => new Set());
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    if (!meId) return;
    const [{ data: fr }, { data: cf }] = await Promise.all([
      supabase.from("friendships").select("*"),
      supabase.from("close_friends").select("friend_id").eq("owner_id", meId),
    ]);
    setRows((fr ?? []) as FriendshipRow[]);
    setCloseFriends(new Set(((cf ?? []) as any[]).map((r) => r.friend_id)));
    setLoaded(true);
  }, [meId]);

  useEffect(() => {
    if (!meId) return;
    void refresh();
    const ch = supabase
      .channel(`perry-friends:${meId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "friendships" },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "close_friends" },
        () => void refresh(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [meId, refresh]);

  const friendIds = useMemo(() => {
    const s = new Set<string>();
    if (!meId) return s;
    rows.forEach((r) => {
      if (r.status !== "accepted") return;
      s.add(r.requester_id === meId ? r.addressee_id : r.requester_id);
    });
    return s;
  }, [rows, meId]);

  const incoming = useMemo(
    () => rows.filter((r) => r.status === "pending" && r.addressee_id === meId),
    [rows, meId],
  );
  const outgoing = useMemo(
    () => rows.filter((r) => r.status === "pending" && r.requester_id === meId),
    [rows, meId],
  );

  const statusWith = useCallback(
    (pid: string): FriendStatus => {
      if (!meId || pid === meId) return "none";
      const row = rows.find(
        (r) =>
          (r.requester_id === meId && r.addressee_id === pid) ||
          (r.requester_id === pid && r.addressee_id === meId),
      );
      if (!row) return "none";
      if (row.status === "accepted") return "friends";
      return row.requester_id === meId ? "outgoing" : "incoming";
    },
    [rows, meId],
  );

  const rowWith = useCallback(
    (pid: string) =>
      rows.find(
        (r) =>
          (r.requester_id === meId && r.addressee_id === pid) ||
          (r.requester_id === pid && r.addressee_id === meId),
      ) ?? null,
    [rows, meId],
  );

  /** Sends a request; surfaces a retry action when the network/DB call fails. */
  const sendRequest: (pid: string, message?: string) => Promise<boolean> = useCallback(
    async (pid: string, message?: string): Promise<boolean> => {
      if (!meId) return false;
      const { data: target } = await supabase
        .from("profiles")
        .select("friend_request_policy")
        .eq("id", pid)
        .maybeSingle();
      if (
        target &&
        (target as { friend_request_policy?: string }).friend_request_policy === "nobody"
      ) {
        toast.error(t("requestsClosed"));
        return false;
      }
      const { error } = await supabase.from("friendships").insert({
        requester_id: meId,
        addressee_id: pid,
        status: "pending",
        request_message: message?.trim() ? message.trim().slice(0, 200) : null,
      });
      if (error) {
        toast.error(t("requestFailed"), {
          description: error.message,
          action: { label: t("retry"), onClick: () => void sendRequest(pid, message) },
        });
        return false;
      }
      toast.success(t("requestSent"));
      // Fire-and-forget: notify the target (never blocks the request flow).
      supabase
        .from("notifications")
        .insert({ profile_id: pid, actor_id: meId, type: "friend_request" })
        .then(({ error }) => {
          if (error) console.debug("notification insert skipped:", error.message);
        });
      await refresh();
      return true;
    },
    [meId, refresh, t],
  );

  const acceptRequest: (id: string) => Promise<boolean> = useCallback(
    async (id: string): Promise<boolean> => {
      const { error } = await supabase
        .from("friendships")
        .update({ status: "accepted", responded_at: new Date().toISOString() })
        .eq("id", id);
      if (error) {
        toast.error(t("requestFailed"), {
          description: error.message,
          action: { label: t("retry"), onClick: () => void acceptRequest(id) },
        });
        return false;
      }
      toast.success(t("requestAccepted"));
      // Fire-and-forget: tell the requester they were accepted.
      void (async () => {
        const { data: row } = await supabase
          .from("friendships")
          .select("requester_id")
          .eq("id", id)
          .maybeSingle();
        const requester = (row as { requester_id?: string } | null)?.requester_id;
        if (!requester || requester === meId) return;
        const { error } = await supabase
          .from("notifications")
          .insert({ profile_id: requester, actor_id: meId, type: "friend_accept" });
        if (error) console.debug("notification insert skipped:", error.message);
      })();
      await refresh();
      return true;
    },
    [meId, refresh, t],
  );

  const removeFriendship: (id: string, notice?: string) => Promise<boolean> = useCallback(
    async (id: string, notice?: string): Promise<boolean> => {
      const { error } = await supabase.from("friendships").delete().eq("id", id);
      if (error) {
        toast.error(t("requestFailed"), {
          description: error.message,
          action: { label: t("retry"), onClick: () => void removeFriendship(id, notice) },
        });
        return false;
      }
      if (notice) toast.success(notice);
      await refresh();
      return true;
    },
    [refresh, t],
  );

  const removeFriendByProfile = useCallback(
    async (pid: string) => {
      const row = rowWith(pid);
      if (row) await removeFriendship(row.id);
    },
    [rowWith, removeFriendship],
  );

  const toggleCloseFriend = useCallback(
    async (pid: string) => {
      if (!meId) return;
      if (closeFriends.has(pid)) {
        const { error } = await supabase
          .from("close_friends")
          .delete()
          .eq("owner_id", meId)
          .eq("friend_id", pid);
        if (error) {
          toast.error(error.message);
          return;
        }
        setCloseFriends((s) => {
          const n = new Set(s);
          n.delete(pid);
          return n;
        });
      } else {
        const { error } = await supabase
          .from("close_friends")
          .insert({ owner_id: meId, friend_id: pid });
        if (error) {
          toast.error(error.message);
          return;
        }
        setCloseFriends((s) => new Set(s).add(pid));
      }
    },
    [meId, closeFriends],
  );

  return {
    rows,
    loaded,
    friendIds,
    incoming,
    outgoing,
    closeFriends,
    statusWith,
    rowWith,
    sendRequest,
    acceptRequest,
    removeFriendship,
    removeFriendByProfile,
    toggleCloseFriend,
    refresh,
  };
}

export type UseFriends = ReturnType<typeof useFriends>;
