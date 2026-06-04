import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PerryAvatar } from "./Avatar";
import { Composer, type ComposerHandle } from "./Composer";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft, Settings, Image as ImageIcon, Plus, Loader2, Reply, X, Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { uploadToBucket } from "@/lib/media-helpers";

interface Profile {
  id: string; full_name: string; username: string; avatar_url: string | null;
}
interface GroupMessage {
  id: string; group_id: string; sender_id: string; content: string;
  message_type: string; media_url: string | null; created_at: string;
  reply_to_id: string | null; deleted_for_everyone: boolean;
}
interface Group { id: string; name: string; description: string | null; avatar_url: string | null; }

interface Props {
  groupId: string;
  me: Profile;
  authUserId: string;
  lang: "en" | "ar";
  t: (k: any) => string;
  onBack: () => void;
  onOpenSettings: () => void;
}

function fmt(ts: string, lang: "en" | "ar") {
  return new Date(ts).toLocaleTimeString(lang === "ar" ? "ar" : "en", { hour: "2-digit", minute: "2-digit" });
}

export function GroupChat({ groupId, me, authUserId, lang, t, onBack, onOpenSettings }: Props) {
  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<Record<string, Profile>>({});
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState<GroupMessage | null>(null);
  const composerRef = useRef<ComposerHandle>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);

  const refresh = useCallback(async () => {
    const [{ data: g }, { data: ms }, { data: mems }] = await Promise.all([
      supabase.from("groups").select("*").eq("id", groupId).maybeSingle(),
      supabase.from("group_messages").select("*").eq("group_id", groupId)
        .order("created_at", { ascending: true }).limit(2000),
      supabase.from("group_members").select("profile_id").eq("group_id", groupId),
    ]);
    setGroup((g as Group) || null);
    setMessages((ms as GroupMessage[]) || []);
    const ids = ((mems || []) as any[]).map((m) => m.profile_id);
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles")
        .select("id, full_name, username, avatar_url").in("id", ids);
      const map: Record<string, Profile> = {};
      (profs || []).forEach((p: any) => (map[p.id] = p));
      setMembers(map);
    }
    setLoading(false);
  }, [groupId]);

  useEffect(() => {
    setLoading(true);
    void refresh();
    const ch = supabase.channel(`group-chat:${groupId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "group_messages",
        filter: `group_id=eq.${groupId}` }, (payload) => {
          const m = payload.new as GroupMessage;
          setMessages((prev) => prev.some((x) => x.id === m.id) ? prev : [...prev, m]);
        })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "group_messages",
        filter: `group_id=eq.${groupId}` }, (payload) => {
          const m = payload.new as GroupMessage;
          setMessages((prev) => prev.map((x) => x.id === m.id ? { ...x, ...m } : x));
        })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "group_messages",
        filter: `group_id=eq.${groupId}` }, (payload) => {
          const m = payload.old as GroupMessage;
          setMessages((prev) => prev.filter((x) => x.id !== m.id));
        })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [groupId, refresh]);

  // Scroll behavior
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
      nearBottomRef.current = dist < 120;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [groupId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const jump = () => { el.scrollTop = el.scrollHeight; };
    nearBottomRef.current = true;
    jump();
    requestAnimationFrame(() => { jump(); requestAnimationFrame(jump); });
    const ro = new ResizeObserver(() => { if (nearBottomRef.current) el.scrollTop = el.scrollHeight; });
    ro.observe(el);
    const t1 = setTimeout(jump, 200);
    const t2 = setTimeout(jump, 600);
    return () => { ro.disconnect(); clearTimeout(t1); clearTimeout(t2); };
  }, [groupId, loading]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && nearBottomRef.current) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  async function send(content: string, type: "text" | "image" = "text", mediaUrl: string | null = null) {
    if (type === "text" && !content.trim()) return;
    const replyId = replyingTo?.id ?? null;
    setReplyingTo(null);
    const tmp: GroupMessage = {
      id: `tmp-${Date.now()}`, group_id: groupId, sender_id: me.id,
      content, message_type: type, media_url: mediaUrl,
      created_at: new Date().toISOString(), reply_to_id: replyId, deleted_for_everyone: false,
    };
    setMessages((p) => [...p, tmp]);
    const { data, error } = await supabase.from("group_messages").insert({
      group_id: groupId, sender_id: me.id, content, message_type: type,
      media_url: mediaUrl, reply_to_id: replyId,
    }).select().single();
    if (error) {
      toast.error(error.message);
      setMessages((p) => p.filter((m) => m.id !== tmp.id));
      return;
    }
    setMessages((p) => {
      const real = data as GroupMessage;
      const without = p.filter((m) => m.id !== tmp.id);
      return without.some((m) => m.id === real.id) ? without : [...without, real];
    });
  }

  async function deleteMessage(m: GroupMessage) {
    const { error } = await supabase.from("group_messages").delete().eq("id", m.id);
    if (error) { toast.error(error.message); return; }
    setMessages((p) => p.filter((x) => x.id !== m.id));
  }

  async function handlePickImage(file: File) {
    const MAX = 50 * 1024 * 1024;
    if (file.size > MAX) { toast.error("Max 50MB"); return; }
    const toastId = toast.loading(t("sending"));
    try {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const { url } = await uploadToBucket(authUserId, file, ext, "img");
      await send("", "image", url);
      toast.dismiss(toastId);
    } catch (e: any) {
      toast.dismiss(toastId);
      toast.error(e?.message || "Upload failed");
    }
  }

  const messagesByGroup = useMemo(() => messages, [messages]);

  if (loading) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </main>
    );
  }

  if (!group) {
    return (
      <main className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        {t("noResults")}
      </main>
    );
  }

  return (
    <main className="flex h-full flex-1 flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-border bg-card/60 px-4 py-3 backdrop-blur">
        <Button variant="ghost" size="icon" className="md:hidden rounded-full" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 rtl-flip" />
        </Button>
        <button onClick={onOpenSettings} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-start">
          <PerryAvatar name={group.name} avatarUrl={group.avatar_url} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{group.name}</div>
            <div className="truncate text-xs text-muted-foreground">
              {Object.keys(members).length} {t("members")}
            </div>
          </div>
        </button>
        <Button variant="ghost" size="icon" className="rounded-full" onClick={onOpenSettings}>
          <Settings className="h-4 w-4" />
        </Button>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="scrollbar-thin flex-1 overflow-y-auto px-4 py-6"
        style={{
          backgroundImage:
            "radial-gradient(color-mix(in oklab, var(--muted-foreground) 8%, transparent) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      >
        {messagesByGroup.length === 0 ? (
          <div className="mt-12 text-center text-sm text-muted-foreground">{t("typeGroupMessage")}</div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
            {messagesByGroup.map((m, i) => {
              const mine = m.sender_id === me.id;
              const prev = messagesByGroup[i - 1];
              const groupStart = !prev || prev.sender_id !== m.sender_id;
              const sender = members[m.sender_id];
              const replied = m.reply_to_id ? messagesByGroup.find((x) => x.id === m.reply_to_id) : null;
              const repliedAuthor = replied ? members[replied.sender_id]?.full_name : "";
              return (
                <div
                  key={m.id}
                  className={cn("group flex items-end gap-1.5 animate-msg-in",
                    mine ? "justify-end" : "justify-start", groupStart ? "mt-2" : "mt-0.5")}
                >
                  {!mine && (
                    <div className={cn("w-8 shrink-0", groupStart ? "" : "invisible")}>
                      {sender && groupStart && (
                        <PerryAvatar name={sender.full_name} avatarUrl={sender.avatar_url} size="sm" />
                      )}
                    </div>
                  )}
                  <div
                    className="relative flex max-w-[78%] flex-col cursor-pointer"
                    onClick={(e) => {
                      const tgt = e.target as HTMLElement;
                      if (tgt.closest("a,button,video,audio,input,textarea,[role='button']")) return;
                      setReplyingTo(m);
                    }}
                    title={t("tapToReply")}
                  >
                    {!mine && groupStart && sender && (
                      <div className="ms-1 mb-0.5 text-[11px] font-semibold text-primary">{sender.full_name}</div>
                    )}
                    {replied && (
                      <div className={cn(
                        "mb-0.5 max-w-full overflow-hidden rounded-lg border-s-2 px-2.5 py-1 text-xs",
                        mine
                          ? "border-primary-foreground/60 bg-[color-mix(in_oklab,var(--bubble-sent)_70%,black_10%)] text-primary-foreground/90"
                          : "border-primary bg-muted text-foreground",
                      )}>
                        <div className="truncate font-semibold opacity-80">{repliedAuthor || "—"}</div>
                        <div className="truncate opacity-90">
                          {replied.message_type === "image" ? "📷" : replied.content}
                        </div>
                      </div>
                    )}
                    {m.deleted_for_everyone ? (
                      <div className="rounded-2xl border border-dashed border-border bg-muted/40 px-3 py-1.5 text-sm italic text-muted-foreground">
                        {t("deleted")}
                      </div>
                    ) : m.message_type === "image" && m.media_url ? (
                      <div className={cn("overflow-hidden rounded-2xl shadow-sm",
                        mine ? "bg-[var(--bubble-sent)]" : "bg-[var(--bubble-received)]")}>
                        <img src={m.media_url} alt="" className="block max-h-80 w-full object-cover" loading="lazy" />
                      </div>
                    ) : (
                      <div className={cn("rounded-2xl px-3.5 py-2 text-sm leading-snug shadow-sm",
                        mine ? "bg-[var(--bubble-sent)] text-[var(--bubble-sent-foreground)] bubble-tail-right"
                             : "bg-[var(--bubble-received)] text-[var(--bubble-received-foreground)] bubble-tail-left")}>
                        <div className="whitespace-pre-wrap break-words">{m.content}</div>
                      </div>
                    )}
                    <div className={cn("mt-0.5 text-[10px] opacity-70", mine ? "text-end" : "text-start")}>
                      {fmt(m.created_at, lang)}
                    </div>
                  </div>
                  {mine && !m.deleted_for_everyone && (
                    <button
                      onClick={() => void deleteMessage(m)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity rounded-full p-1 hover:bg-accent"
                      aria-label={t("deleteForEveryone")}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-border bg-card/60 px-4 py-3 backdrop-blur">
        {replyingTo && (
          <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2 rounded-lg border-s-4 border-primary bg-muted px-3 py-1.5 text-xs">
            <Reply className="h-3.5 w-3.5 text-primary rtl-flip" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-primary">
                {t("replyingTo")} {members[replyingTo.sender_id]?.full_name || "—"}
              </div>
              <div className="truncate text-muted-foreground">
                {replyingTo.message_type === "image" ? "📷" : replyingTo.content}
              </div>
            </div>
            <button onClick={() => setReplyingTo(null)} className="rounded p-1 hover:bg-accent">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <input ref={fileRef} type="file" accept="image/*" hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void handlePickImage(f); e.target.value = ""; }} />
          <Button type="button" variant="ghost" size="icon"
            className="h-11 w-11 shrink-0 rounded-full" onClick={() => fileRef.current?.click()}>
            <ImageIcon className="h-5 w-5" />
          </Button>
          <Composer
            ref={composerRef}
            placeholder={t("typeGroupMessage")}
            sendLabel={t("send")}
            micLabel={t("recordVoice")}
            editing={false}
            onSend={(text) => void send(text)}
            onStartRecord={() => toast(t("recordVoice"))}
          />
        </div>
      </div>
    </main>
  );
}