import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PerryAvatar } from "./Avatar";
import { Composer, type ComposerHandle } from "./Composer";
import { VoicePlayer } from "./VoicePlayer";
import { GifPicker } from "./GifPicker";
import { MediaLightbox } from "./MediaLightbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ArrowLeft,
  Settings,
  Image as ImageIcon,
  Plus,
  Loader2,
  CheckCheck,
  Reply,
  X,
  Trash2,
  Smile,
  Sticker,
  Mic,
  Square,
  MoreVertical,
  Pencil,
  Check,
  Copy,
  SmilePlus,
  Film,
  Music,
  FileText,
  Download,
  Send,
  Pin,
  PinOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import EmojiPicker, { Theme as EmojiTheme } from "emoji-picker-react";
import {
  uploadToBucket,
  UploadRejected,
  getDeletedForMe,
  addDeletedForMe,
} from "@/lib/media-helpers";
import { nameplateStyle } from "@/lib/shop";
import { uploadErrorMessage, sanitizeText, genericError } from "@/lib/security";
import { loadCachedMessages, saveCachedMessages } from "@/lib/local-cache";
import {
  ArrowLeft as PhArrowLeft,
  GearSix,
  Plus as PhPlus,
  Smiley,
  Sticker as PhSticker,
} from "@phosphor-icons/react";
import { SecureImg, SecureVideo, SecureAudio, SecureFileLink } from "./SecureMedia";
import { usePerry, chatThemeStyle } from "@/lib/perry-context";

const STICKERS = [
  "🎉",
  "🔥",
  "😂",
  "😍",
  "🥳",
  "😎",
  "🤩",
  "😭",
  "🤔",
  "👏",
  "🙏",
  "💯",
  "💖",
  "🌹",
  "🌟",
  "🍕",
  "☕",
  "🎂",
  "🎁",
  "⚽",
  "🐶",
  "🐱",
  "🦄",
  "🌈",
  "🚀",
  "✨",
  "💎",
  "🎵",
  "📚",
  "💡",
];
const STICKER_PREFIX = "::sticker::";
const QUICK_REACTIONS = ["❤️", "😂", "😮", "😢", "👍", "🔥"];
const EDIT_WINDOW_MS = 15 * 60 * 1000;

interface Profile {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  equipped_frame?: string | null;
  equipped_nameplate?: string | null;
}
interface GroupMessage {
  id: string;
  group_id: string;
  sender_id: string;
  content: string;
  message_type: string;
  media_url: string | null;
  created_at: string;
  reply_to_id: string | null;
  deleted_for_everyone: boolean;
  edited_at: string | null;
}
interface Reaction {
  id: string;
  message_id: string;
  profile_id: string;
  emoji: string;
}
interface GroupPin {
  message_id: string;
  group_id: string;
  pinned_by: string;
  created_at: string;
}
interface Group {
  id: string;
  name: string;
  description: string | null;
  avatar_url: string | null;
}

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
  return new Date(ts).toLocaleTimeString(lang === "ar" ? "ar" : "en", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function getDayLabel(ts: string, lang: "en" | "ar"): string {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const isSame = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (isSame(d, today)) return lang === "ar" ? "اليوم" : "Today";
  if (isSame(d, yesterday)) return lang === "ar" ? "أمس" : "Yesterday";

  const diffDays = Math.floor((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 7) {
    return d.toLocaleDateString(lang === "ar" ? "ar" : "en", { weekday: "long" });
  }

  return d.toLocaleDateString(lang === "ar" ? "ar" : "en", {
    day: "2-digit",
    month: "short",
    year: diffDays > 365 ? "numeric" : undefined,
  });
}

function DateDivider({ label }: { label: string }) {
  return (
    <div className="my-3 flex items-center justify-center">
      <div className="rounded-lg bg-card/60 px-3 py-1 text-[11px] font-medium text-muted-foreground backdrop-blur-sm border border-border/50 shadow-sm">
        {label}
      </div>
    </div>
  );
}

export function GroupChat({ groupId, me, authUserId, lang, t, onBack, onOpenSettings }: Props) {
  const { theme, chatThemeFor } = usePerry();
  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<Record<string, Profile>>({});
  const [isAdmin, setIsAdmin] = useState(false);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const mediaItems = useMemo(
    () =>
      messages
        .filter(
          (m) =>
            m.media_url &&
            (m.message_type === "image" || m.message_type === "gif" || m.message_type === "video"),
        )
        .map((m) => ({ id: m.id, url: m.media_url as string, type: m.message_type })),
    [messages],
  );
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [pins, setPins] = useState<GroupPin[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState<GroupMessage | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [deletedForMe, setDeletedForMe] = useState<Set<string>>(() => getDeletedForMe());
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; scope: "me" | "all" } | null>(
    null,
  );

  const composerRef = useRef<ComposerHandle>(null);
  const imgRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<BlobPart[]>([]);

  const refresh = useCallback(async () => {
    // Instant paint from the on-device cache while the network fetch runs.
    setMessages((prev) =>
      prev.length ? prev : loadCachedMessages<GroupMessage>(me.id, "group", groupId),
    );
    const [{ data: g }, { data: ms }, { data: mems }, { data: pl }] = await Promise.all([
      supabase.from("groups").select("*").eq("id", groupId).maybeSingle(),
      supabase
        .from("group_messages")
        .select("*")
        .eq("group_id", groupId)
        .order("created_at", { ascending: true })
        .limit(2500),
      supabase.from("group_members").select("profile_id").eq("group_id", groupId),
      supabase.from("group_message_pins").select("*").eq("group_id", groupId),
    ]);
    setGroup((g as Group) || null);
    setPins((pl as GroupPin[]) || []);
    const msgList = (ms as GroupMessage[]) || [];
    setMessages(msgList);
    saveCachedMessages(me.id, "group", groupId, msgList);
    const ids = ((mems || []) as any[]).map((m) => m.profile_id);
    if (ids.length) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url, equipped_frame, equipped_nameplate")
        .in("id", ids);
      const map: Record<string, Profile> = {};
      (profs || []).forEach((p: any) => (map[p.id] = p));
      setMembers(map);
    }
    const { data: meRow } = await supabase
      .from("group_members")
      .select("role")
      .eq("group_id", groupId)
      .eq("profile_id", me.id)
      .maybeSingle();
    setIsAdmin((meRow as any)?.role === "admin");
    if (msgList.length) {
      const { data: rx } = await supabase
        .from("group_message_reactions")
        .select("*")
        .in(
          "message_id",
          msgList.map((m) => m.id),
        );
      setReactions((rx as Reaction[]) || []);
    } else {
      setReactions([]);
    }
    setLoading(false);
  }, [groupId]);

  // Keep the on-device message cache fresh (sends, realtime, deletes).
  useEffect(() => {
    if (!me?.id || !messages.length) return;
    saveCachedMessages(me.id, "group", groupId, messages);
  }, [me?.id, groupId, messages]);

  useEffect(() => {
    setLoading(true);
    void refresh();
    const ch = supabase
      .channel(`group-chat:${groupId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "group_messages",
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          const m = payload.new as GroupMessage;
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "group_messages",
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          const m = payload.new as GroupMessage;
          setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, ...m } : x)));
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "group_messages",
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          const m = payload.old as GroupMessage;
          setMessages((prev) => prev.filter((x) => x.id !== m.id));
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "group_message_pins",
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          const pin = payload.new as GroupPin;
          setPins((prev) =>
            prev.some((x) => x.message_id === pin.message_id) ? prev : [...prev, pin],
          );
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "group_message_pins",
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          const pin = payload.old as GroupPin;
          setPins((prev) => prev.filter((x) => x.message_id !== pin.message_id));
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "group_message_reactions" },
        (payload) => {
          const r = payload.new as Reaction;
          setReactions((prev) => (prev.some((x) => x.id === r.id) ? prev : [...prev, r]));
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "group_message_reactions" },
        (payload) => {
          const r = payload.old as Reaction;
          setReactions((prev) => prev.filter((x) => x.id !== r.id));
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [groupId, refresh]);

  // Scroll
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
    const jump = () => {
      el.scrollTop = el.scrollHeight;
    };
    nearBottomRef.current = true;
    jump();
    requestAnimationFrame(() => {
      jump();
      requestAnimationFrame(jump);
    });
    const ro = new ResizeObserver(() => {
      if (nearBottomRef.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    const t1 = setTimeout(jump, 200);
    const t2 = setTimeout(jump, 600);
    return () => {
      ro.disconnect();
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [groupId, loading]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && nearBottomRef.current) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  const visibleMessages = useMemo(
    () => messages.filter((m) => !deletedForMe.has(m.id)),
    [messages, deletedForMe],
  );

  const reactionsByMsg = useMemo(() => {
    const map = new Map<string, Reaction[]>();
    reactions.forEach((r) => {
      const arr = map.get(r.message_id) || [];
      arr.push(r);
      map.set(r.message_id, arr);
    });
    return map;
  }, [reactions]);

  async function send(
    content: string,
    type: "text" | "image" | "video" | "audio" | "voice" | "file" | "sticker" | "gif" = "text",
    mediaUrl: string | null = null,
  ) {
    if (editingId) {
      const { error } = await supabase
        .from("group_messages")
        .update({ content, edited_at: new Date().toISOString() })
        .eq("id", editingId);
      if (error) {
        toast.error(error.message);
        return;
      }
      setEditingId(null);
      composerRef.current?.clear();
      return;
    }
    if (type === "text" && !content.trim()) return;
    content = sanitizeText(content, 4000);
    const replyId = replyingTo?.id ?? null;
    setReplyingTo(null);
    const tmp: GroupMessage = {
      id: `tmp-${Date.now()}`,
      group_id: groupId,
      sender_id: me.id,
      content,
      message_type: type,
      media_url: mediaUrl,
      created_at: new Date().toISOString(),
      reply_to_id: replyId,
      deleted_for_everyone: false,
      edited_at: null,
    };
    setMessages((p) => [...p, tmp]);
    const { data, error } = await supabase
      .from("group_messages")
      .insert({
        group_id: groupId,
        sender_id: me.id,
        content,
        message_type: type,
        media_url: mediaUrl,
        reply_to_id: replyId,
      })
      .select()
      .single();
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

  async function deleteForEveryone(m: GroupMessage) {
    const { error } = await supabase
      .from("group_messages")
      .update({ deleted_for_everyone: true, content: "", media_url: null })
      .eq("id", m.id);
    if (error) toast.error(error.message);
  }
  function deleteForMeLocal(id: string) {
    addDeletedForMe(id);
    setDeletedForMe(getDeletedForMe());
  }

  async function toggleReaction(messageId: string, emoji: string) {
    const existing = reactions.find(
      (r) => r.message_id === messageId && r.profile_id === me.id && r.emoji === emoji,
    );
    if (existing) {
      const { error } = await supabase
        .from("group_message_reactions")
        .delete()
        .eq("id", existing.id);
      if (error) toast.error(error.message);
    } else {
      const { error } = await supabase
        .from("group_message_reactions")
        .insert({ message_id: messageId, profile_id: me.id, emoji });
      if (error) toast.error(error.message);
    }
  }

  async function toggleGroupPin(m: GroupMessage) {
    const isPinned = pins.some((x) => x.message_id === m.id);
    if (isPinned) {
      const { error } = await supabase.from("group_message_pins").delete().eq("message_id", m.id);
      if (error) {
        toast.error(lang === "ar" ? "تعذّر إلغاء التثبيت" : "Couldn't unpin");
        return;
      }
      setPins((prev) => prev.filter((x) => x.message_id !== m.id));
      return;
    }
    if (pins.length >= 3) {
      toast.error(t("pinLimit"));
      return;
    }
    const { error } = await supabase
      .from("group_message_pins")
      .insert({ message_id: m.id, group_id: groupId, pinned_by: me.id });
    if (error) {
      toast.error(
        error.message.includes("pin_limit")
          ? t("pinLimit")
          : lang === "ar"
            ? "تعذّر التثبيت"
            : "Couldn't pin",
      );
      return;
    }
    setPins((prev) =>
      prev.some((x) => x.message_id === m.id)
        ? prev
        : [
            ...prev,
            {
              message_id: m.id,
              group_id: groupId,
              pinned_by: me.id,
              created_at: new Date().toISOString(),
            },
          ],
    );
  }

  async function handleUpload(
    file: File,
    kind: "image" | "video" | "audio" | "file",
    prefix: string,
  ) {
    const MAX = 50 * 1024 * 1024;
    if (file.size > MAX) {
      toast.error("Max 50MB");
      return;
    }
    const toastId = toast.loading(t("sending"));
    try {
      const ext = (file.name.split(".").pop() || "bin").toLowerCase();
      const { url } = await uploadToBucket(authUserId, file, ext, prefix, kind);
      const content = kind === "file" ? sanitizeText(file.name, 120) : "";
      await send(content, kind, url);
      toast.dismiss(toastId);
    } catch (e: any) {
      toast.dismiss(toastId);
      toast.error(
        e instanceof UploadRejected ? uploadErrorMessage(e.reason, lang, kind) : genericError(lang),
      );
    }
  }

  // Voice recording
  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      recChunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) recChunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(recChunksRef.current, { type: "audio/webm" });
        if (blob.size < 1000) return;
        const toastId = toast.loading(t("sending"));
        try {
          const { url } = await uploadToBucket(authUserId, blob, "webm", "voice", "voice");
          await send("", "voice", url);
          toast.dismiss(toastId);
        } catch (e: any) {
          toast.dismiss(toastId);
          toast.error(genericError(lang));
        }
      };
      rec.start();
      mediaRecRef.current = rec;
      setRecording(true);
    } catch (e: any) {
      toast.error(e?.message || "Mic blocked");
    }
  }
  function stopRecording() {
    mediaRecRef.current?.stop();
    mediaRecRef.current = null;
    setRecording(false);
  }

  function startEdit(m: GroupMessage) {
    setEditingId(m.id);
    composerRef.current?.setText(m.content);
  }
  function cancelEdit() {
    setEditingId(null);
    composerRef.current?.clear();
  }

  function copyText(m: GroupMessage) {
    const text =
      m.message_type === "sticker" && m.content.startsWith(STICKER_PREFIX)
        ? m.content.slice(STICKER_PREFIX.length)
        : m.content;
    if (!text) return;
    navigator.clipboard.writeText(text).then(
      () => toast.success(t("copied" as any) || "Copied"),
      () => toast.error("Copy failed"),
    );
  }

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
    <main className="flex h-full min-w-0 flex-1 flex-col">
      {/* Header */}
      <div className="glass-bar mx-2 mt-2 flex items-center gap-2 rounded-2xl px-3 py-2.5 sm:gap-3 sm:px-4 shadow-[0_14px_34px_-20px_rgba(0,0,0,0.65)] md:mx-3 md:mt-3 md:rounded-3xl">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden rounded-full icon-glass"
          onClick={onBack}
        >
          <PhArrowLeft className="h-4 w-4 rtl-flip" weight="bold" />
        </Button>
        <button
          onClick={onOpenSettings}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-start"
        >
          <PerryAvatar name={group.name} avatarUrl={group.avatar_url} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{group.name}</div>
            <div className="truncate text-xs text-muted-foreground">
              {Object.keys(members).length} {t("members")}
            </div>
          </div>
        </button>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-full icon-glass"
          onClick={onOpenSettings}
        >
          <GearSix className="h-4 w-4" weight="bold" />
        </Button>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="scrollbar-thin flex-1 overflow-y-auto px-4 py-6"
        style={chatThemeStyle(chatThemeFor(groupId))}
      >
        {visibleMessages.length === 0 ? (
          <div className="mt-12 text-center text-sm text-muted-foreground">
            {t("typeGroupMessage")}
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
            {pins.length > 0 && (
              <div className="sticky top-0 z-20 mb-1 space-y-1 rounded-2xl border border-border bg-card/90 p-1.5 shadow-sm backdrop-blur">
                {pins.map((pn) => {
                  const pm = messages.find((x) => x.id === pn.message_id);
                  if (!pm || pm.deleted_for_everyone) return null;
                  return (
                    <div
                      key={pn.message_id}
                      className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-accent"
                    >
                      <Pin className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <button
                        className="min-w-0 flex-1 truncate text-start text-xs"
                        onClick={() =>
                          document
                            .getElementById(`msg-${pn.message_id}`)
                            ?.scrollIntoView({ behavior: "smooth", block: "center" })
                        }
                      >
                        {pm.message_type === "text" ? pm.content : `[${pm.message_type}]`}
                      </button>
                      <button
                        onClick={() => void toggleGroupPin(pm)}
                        aria-label={lang === "ar" ? "إلغاء التثبيت" : "Unpin"}
                        className="grid h-5 w-5 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            {visibleMessages.map((m, i) => {
              const mine = m.sender_id === me.id;
              const prev = visibleMessages[i - 1];
              const groupStart = !prev || prev.sender_id !== m.sender_id;
              const showDayDivider =
                !prev || getDayLabel(m.created_at, lang) !== getDayLabel(prev.created_at, lang);
              const sender = members[m.sender_id];
              const replied = m.reply_to_id ? messages.find((x) => x.id === m.reply_to_id) : null;
              const repliedAuthor = replied ? members[replied.sender_id]?.full_name : "";
              const rx = reactionsByMsg.get(m.id) || [];
              const isPinned = pins.some((x) => x.message_id === m.id);
              const groupedRx = rx.reduce<Record<string, { count: number; mine: boolean }>>(
                (acc, r) => {
                  acc[r.emoji] = acc[r.emoji] || { count: 0, mine: false };
                  acc[r.emoji].count += 1;
                  if (r.profile_id === me.id) acc[r.emoji].mine = true;
                  return acc;
                },
                {},
              );
              const canEdit =
                mine &&
                m.message_type === "text" &&
                !m.deleted_for_everyone &&
                Date.now() - new Date(m.created_at).getTime() < EDIT_WINDOW_MS;
              const canDeleteAll = !m.deleted_for_everyone && (mine || isAdmin);
              const isSticker =
                m.message_type === "sticker" && m.content.startsWith(STICKER_PREFIX);

              return (
                <div key={m.id} className="contents">
                  {showDayDivider && <DateDivider label={getDayLabel(m.created_at, lang)} />}
                  <div
                    id={`msg-${m.id}`}
                    className={cn(
                      "group flex items-end gap-1.5 animate-msg-in",
                      mine ? "justify-end" : "justify-start",
                      groupStart ? "mt-2" : "mt-0.5",
                    )}
                  >
                    {!mine && (
                      <div className={cn("w-8 shrink-0", groupStart ? "" : "invisible")}>
                        {sender && groupStart && (
                          <PerryAvatar
                            name={sender.full_name}
                            avatarUrl={sender.avatar_url}
                            size="sm"
                            frame={sender.equipped_frame}
                          />
                        )}
                      </div>
                    )}
                    <div className="relative flex max-w-[78%] flex-col">
                      {!mine && groupStart && sender && (
                        <div
                          className="ms-1 mb-0.5 inline-block w-fit rounded-md px-1.5 py-0.5 text-[11px] font-semibold"
                          style={
                            nameplateStyle(sender.equipped_nameplate)
                              ? {
                                  background: nameplateStyle(sender.equipped_nameplate)!,
                                  color: "#fff",
                                }
                              : { color: "var(--primary)" }
                          }
                        >
                          {sender.full_name}
                        </div>
                      )}
                      {replied && (
                        <div
                          className={cn(
                            "mb-0.5 max-w-full overflow-hidden rounded-lg border-s-2 px-2.5 py-1 text-xs",
                            mine
                              ? "border-primary-foreground/60 bg-[color-mix(in_oklab,var(--bubble-sent)_70%,black_10%)] text-primary-foreground/90"
                              : "border-primary bg-muted text-foreground",
                          )}
                        >
                          <div className="truncate font-semibold opacity-80">
                            {repliedAuthor || "—"}
                          </div>
                          <div className="truncate opacity-90">
                            {replied.message_type === "image"
                              ? "📷"
                              : replied.message_type === "video"
                                ? "🎬"
                                : replied.message_type === "voice"
                                  ? "🎙️"
                                  : replied.message_type === "audio"
                                    ? "🎵"
                                    : replied.message_type === "file"
                                      ? `📎 ${replied.content}`
                                      : replied.content}
                          </div>
                        </div>
                      )}
                      <div
                        className="cursor-pointer"
                        onClick={(e) => {
                          const tgt = e.target as HTMLElement;
                          if (tgt.closest("a,button,video,audio,input,textarea,[role='button']"))
                            return;
                          if (m.deleted_for_everyone) return;
                          setReplyingTo(m);
                        }}
                        title={t("tapToReply")}
                      >
                        {m.deleted_for_everyone ? (
                          <div className="rounded-2xl border border-dashed border-border bg-muted/40 px-3 py-1.5 text-sm italic text-muted-foreground">
                            {t("deleted")}
                          </div>
                        ) : isSticker ? (
                          <div className="text-5xl leading-none">
                            {m.content.slice(STICKER_PREFIX.length)}
                          </div>
                        ) : m.message_type === "image" && m.media_url ? (
                          <div
                            onClick={() => {
                              const i = mediaItems.findIndex((x) => x.id === m.id);
                              if (i >= 0) setLightbox(i);
                            }}
                            className={cn(
                              "cursor-zoom-in overflow-hidden rounded-2xl shadow-sm",
                              mine ? "bubble-sent-grad" : "bg-[var(--bubble-received)]",
                            )}
                          >
                            <SecureImg
                              url={m.media_url}
                              alt=""
                              className="block max-h-80 w-full object-cover"
                              loading="lazy"
                            />
                            {m.content && (
                              <div
                                className={cn(
                                  "px-3 py-1.5 text-sm",
                                  mine
                                    ? "text-[var(--bubble-sent-foreground)]"
                                    : "text-[var(--bubble-received-foreground)]",
                                )}
                              >
                                {m.content}
                              </div>
                            )}
                          </div>
                        ) : m.message_type === "video" && m.media_url ? (
                          <div
                            onClick={() => {
                              const i = mediaItems.findIndex((x) => x.id === m.id);
                              if (i >= 0) setLightbox(i);
                            }}
                            className={cn(
                              "cursor-pointer overflow-hidden rounded-2xl shadow-sm",
                              mine ? "bubble-sent-grad" : "bg-[var(--bubble-received)]",
                            )}
                          >
                            <SecureVideo
                              url={m.media_url}
                              controls
                              className="block max-h-80 w-full"
                            />
                          </div>
                        ) : m.message_type === "audio" && m.media_url ? (
                          <div
                            className={cn(
                              "rounded-2xl px-3 py-2",
                              mine ? "bubble-sent-grad" : "bg-[var(--bubble-received)]",
                            )}
                          >
                            <SecureAudio url={m.media_url} controls className="max-w-full" />
                          </div>
                        ) : m.message_type === "voice" && m.media_url ? (
                          <div
                            className={cn(
                              "rounded-2xl px-2 py-1.5 min-w-[180px]",
                              mine ? "bubble-sent-grad" : "bg-[var(--bubble-received)]",
                            )}
                          >
                            <VoicePlayer src={m.media_url} mine={mine} />
                          </div>
                        ) : m.message_type === "gif" && m.media_url ? (
                          <div
                            onClick={() => {
                              const i = mediaItems.findIndex((x) => x.id === m.id);
                              if (i >= 0) setLightbox(i);
                            }}
                            className="cursor-zoom-in"
                          >
                            <SecureImg
                              url={m.media_url}
                              alt="gif"
                              className="max-h-60 rounded-2xl"
                            />
                          </div>
                        ) : m.message_type === "file" && m.media_url ? (
                          <SecureFileLink
                            url={m.media_url}
                            className={cn(
                              "flex items-center gap-2 rounded-2xl px-3 py-2 text-sm",
                              mine
                                ? "bubble-sent-grad text-[var(--bubble-sent-foreground)]"
                                : "bg-[var(--bubble-received)] text-[var(--bubble-received-foreground)]",
                            )}
                          >
                            <FileText className="h-4 w-4" />
                            <span className="flex-1 truncate">{m.content || "file"}</span>
                            <Download className="h-4 w-4" />
                          </SecureFileLink>
                        ) : (
                          <div
                            className={cn(
                              "rounded-2xl px-3.5 py-2 text-sm leading-snug shadow-sm",
                              mine
                                ? "bubble-sent-grad text-[var(--bubble-sent-foreground)] bubble-tail-right"
                                : "bg-[var(--bubble-received)] text-[var(--bubble-received-foreground)] bubble-tail-left",
                            )}
                          >
                            <div className="whitespace-pre-wrap break-words">{m.content}</div>
                          </div>
                        )}
                      </div>

                      {/* Reactions chips */}
                      {Object.keys(groupedRx).length > 0 && (
                        <div
                          className={cn(
                            "mt-1 flex flex-wrap gap-1",
                            mine ? "justify-end" : "justify-start",
                          )}
                        >
                          {Object.entries(groupedRx).map(([emoji, info]) => (
                            <button
                              key={emoji}
                              onClick={() => void toggleReaction(m.id, emoji)}
                              className={cn(
                                "flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs",
                                info.mine
                                  ? "border-primary bg-primary/10"
                                  : "border-border bg-card",
                              )}
                            >
                              <span>{emoji}</span>
                              <span className="text-[10px] opacity-80">{info.count}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      <div
                        className={cn(
                          "mt-0.5 flex items-center gap-1 text-[10px] opacity-70",
                          mine ? "justify-end" : "justify-start",
                        )}
                      >
                        {isPinned && (
                          <Pin className="h-3 w-3 text-primary" aria-label={t("pinMessage")} />
                        )}
                        {m.edited_at && !m.deleted_for_everyone && <span>{t("edited")}</span>}
                        <span>{fmt(m.created_at, lang)}</span>
                        {mine && (
                          <span className="inline-flex" title={t("deliveredAt")}>
                            {m.id.startsWith("tmp-") ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <CheckCheck className="h-3 w-3" />
                            )}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action menu */}
                    {!m.deleted_for_everyone && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            className="opacity-0 group-hover:opacity-100 transition-opacity rounded-full p-1 hover:bg-accent"
                            aria-label="actions"
                          >
                            <MoreVertical className="h-3.5 w-3.5 text-muted-foreground" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align={mine ? "end" : "start"} className="w-48">
                          <div className="flex justify-around px-1 py-1">
                            {QUICK_REACTIONS.map((e) => (
                              <button
                                key={e}
                                onClick={() => void toggleReaction(m.id, e)}
                                className="text-lg hover:scale-125 transition-transform"
                              >
                                {e}
                              </button>
                            ))}
                          </div>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => setReplyingTo(m)}>
                            <Reply className="h-4 w-4 me-2 rtl-flip" />
                            {t("reply" as any) || "Reply"}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => void toggleGroupPin(m)}>
                            {isPinned ? (
                              <PinOff className="h-4 w-4 me-2" />
                            ) : (
                              <Pin className="h-4 w-4 me-2" />
                            )}
                            {isPinned ? t("unpinMessage") : t("pinMessage")}
                          </DropdownMenuItem>
                          {(m.message_type === "text" || isSticker) && (
                            <DropdownMenuItem onClick={() => copyText(m)}>
                              <Copy className="h-4 w-4 me-2" />
                              {t("copyText")}
                            </DropdownMenuItem>
                          )}
                          {canEdit && (
                            <DropdownMenuItem onClick={() => startEdit(m)}>
                              <Pencil className="h-4 w-4 me-2" />
                              {t("edit" as any) || "Edit"}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={() => setConfirmDelete({ id: m.id, scope: "me" })}
                          >
                            <Trash2 className="h-4 w-4 me-2" />
                            {t("deleteForMe")}
                          </DropdownMenuItem>
                          {canDeleteAll && (
                            <DropdownMenuItem
                              onClick={() => setConfirmDelete({ id: m.id, scope: "all" })}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="h-4 w-4 me-2" />
                              {t("deleteForEveryone")}
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="glass-bar mx-2 mb-2 rounded-2xl px-4 py-3 shadow-[0_-14px_34px_-20px_rgba(0,0,0,0.65)] md:mx-3 md:mb-3 md:rounded-3xl">
        {editingId && (
          <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2 rounded-lg border-s-4 border-amber-500 bg-muted px-3 py-1.5 text-xs">
            <Pencil className="h-3.5 w-3.5 text-amber-600" />
            <span className="flex-1 font-semibold text-amber-700">
              {t("edit" as any) || "Edit"}
            </span>
            <button onClick={cancelEdit} className="rounded p-1 hover:bg-accent">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {replyingTo && !editingId && (
          <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2 rounded-lg border-s-4 border-primary bg-muted px-3 py-1.5 text-xs">
            <Reply className="h-3.5 w-3.5 text-primary rtl-flip" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-primary">
                {t("replyingTo")} {members[replyingTo.sender_id]?.full_name || "—"}
              </div>
              <div className="truncate text-muted-foreground">
                {replyingTo.message_type === "image"
                  ? "📷"
                  : replyingTo.message_type === "video"
                    ? "🎬"
                    : replyingTo.message_type === "voice"
                      ? "🎙️"
                      : replyingTo.message_type === "file"
                        ? `📎 ${replyingTo.content}`
                        : replyingTo.content}
              </div>
            </div>
            <button onClick={() => setReplyingTo(null)} className="rounded p-1 hover:bg-accent">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div className="mx-auto flex max-w-3xl items-center gap-1.5">
          <input
            ref={imgRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUpload(f, "image", "img");
              e.target.value = "";
            }}
          />
          <input
            ref={videoRef}
            type="file"
            accept="video/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUpload(f, "video", "vid");
              e.target.value = "";
            }}
          />
          <input
            ref={audioRef}
            type="file"
            accept="audio/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUpload(f, "audio", "aud");
              e.target.value = "";
            }}
          />
          <input
            ref={fileRef}
            type="file"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUpload(f, "file", "file");
              e.target.value = "";
            }}
          />

          {/* Plus / attach */}
          <Popover open={attachOpen} onOpenChange={setAttachOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 shrink-0 rounded-full icon-glass"
              >
                <PhPlus className="h-5 w-5" weight="bold" />
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="start" className="w-56 p-2">
              <button
                onClick={() => {
                  setAttachOpen(false);
                  imgRef.current?.click();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent"
              >
                <ImageIcon className="h-4 w-4 text-primary" />
                {t("attachImage")}
              </button>
              <button
                onClick={() => {
                  setAttachOpen(false);
                  videoRef.current?.click();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent"
              >
                <Film className="h-4 w-4 text-primary" />
                {t("attachVideo")}
              </button>
              <button
                onClick={() => {
                  setAttachOpen(false);
                  audioRef.current?.click();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent"
              >
                <Music className="h-4 w-4 text-primary" />
                {t("attachAudio")}
              </button>
              <button
                onClick={() => {
                  setAttachOpen(false);
                  fileRef.current?.click();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent"
              >
                <FileText className="h-4 w-4 text-primary" />
                {t("attachFile")}
              </button>
            </PopoverContent>
          </Popover>

          {/* Emoji */}
          <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 shrink-0 rounded-full icon-glass"
              >
                <Smiley className="h-5 w-5" weight="bold" />
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="start" className="w-auto border-0 p-0">
              <EmojiPicker
                onEmojiClick={(d) => {
                  composerRef.current?.appendText(d.emoji);
                }}
                theme={theme === "dark" ? EmojiTheme.DARK : EmojiTheme.LIGHT}
                lazyLoadEmojis
                searchDisabled={false}
                width={320}
                height={380}
              />
            </PopoverContent>
          </Popover>

          {/* Stickers */}
          <Popover open={stickerOpen} onOpenChange={setStickerOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 shrink-0 rounded-full icon-glass"
              >
                <PhSticker className="h-5 w-5" weight="bold" />
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="start" className="w-72 p-2">
              <div className="mb-2 text-xs font-semibold text-muted-foreground">
                {t("stickers")}
              </div>
              <div className="grid grid-cols-6 gap-1">
                {STICKERS.map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setStickerOpen(false);
                      void send(STICKER_PREFIX + s, "sticker");
                    }}
                    className="h-10 w-10 rounded-md text-2xl hover:bg-accent"
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="mt-2">
                <GifPicker
                  lang={lang}
                  onPick={(gif) => {
                    setStickerOpen(false);
                    void send("", "gif", gif.url);
                  }}
                />
              </div>
            </PopoverContent>
          </Popover>

          <Composer
            ref={composerRef}
            placeholder={t("typeGroupMessage")}
            sendLabel={t("send")}
            micLabel={t("recordVoice")}
            editing={!!editingId}
            onSend={(text) => void send(text)}
            onStartRecord={() => void startRecording()}
          />

          {recording && (
            <Button
              type="button"
              size="icon"
              variant="destructive"
              className="h-11 w-11 shrink-0 rounded-full animate-pulse"
              onClick={stopRecording}
            >
              <Square className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <AlertDialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmDelete?.scope === "all" ? t("deleteForEveryone") : t("deleteForMe")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDelete?.scope === "all"
                ? t("confirmDeleteAll" as any) || "This will delete the message for everyone."
                : t("confirmDeleteMe" as any) || "This will hide the message only for you."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel" as any) || "Cancel"}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!confirmDelete) return;
                if (confirmDelete.scope === "me") deleteForMeLocal(confirmDelete.id);
                else {
                  const m = messages.find((x) => x.id === confirmDelete.id);
                  if (m) void deleteForEveryone(m);
                }
                setConfirmDelete(null);
              }}
            >
              {t("delete" as any) || "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <MediaLightbox
        items={mediaItems}
        index={lightbox}
        onIndex={setLightbox}
        onClose={() => setLightbox(null)}
      />
    </main>
  );
}
