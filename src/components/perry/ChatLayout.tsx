import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pin as PinIcon, Star as StarIcon, X as CloseIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { usePerry, chatThemeStyle } from "@/lib/perry-context";
import { ChatThemePicker } from "./ChatThemePicker";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { PerryAvatar } from "./Avatar";
import { EmojiGlyph, renderEmojiText, EMOJI_SM } from "@/lib/emoji-glyphs";
import { StoryRing } from "./StoryRing";
import { MediaLightbox } from "./MediaLightbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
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
  Search,
  Send,
  LogOut,
  MessageCircle,
  ArrowLeft,
  Loader2,
  Smile,
  Sticker,
  Phone,
  Video,
  PhoneOff,
  Image as ImageIcon,
  Mic,
  Square,
  MoreVertical,
  Bookmark,
  Share2,
  BarChart3,
  Pencil,
  Trash2,
  Check,
  CheckCheck,
  SmilePlus,
  X,
  Reply,
  CornerUpLeft,
  ChevronDown,
  Plus,
  Eye,
  Film,
  Timer,
  Clock,
  History,
  Music,
  FileText,
  Download,
  PhoneCall,
  User,
  Languages,
  Sun,
  Moon,
  Ban,
  Copy,
  Info,
  Forward,
  Eraser,
  UsersRound,
  Wallpaper,
  Settings as SettingsIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import EmojiPicker, { Theme as EmojiTheme } from "emoji-picker-react";
import { VoicePlayer } from "./VoicePlayer";
import {
  ArrowLeft as PhArrowLeft,
  DotsThreeVertical,
  MagnifyingGlass,
  PhoneCall as PhPhoneCall,
  Plus as PhPlus,
  Smiley,
  Sticker as PhSticker,
  VideoCamera,
} from "@phosphor-icons/react";
import { SecureImg, SecureVideo, SecureFileLink } from "./SecureMedia";
import { GifPicker } from "./GifPicker";
import { Composer, type ComposerHandle } from "./Composer";
import { useTyping } from "@/lib/typing";
import { loadCachedMessages, saveCachedMessages } from "@/lib/local-cache";
import { CallManager } from "./CallManager";
import { CallLogSheet } from "./CallLogSheet";
import { SettingsPanel } from "./SettingsPanel";
import { FriendRequestDialog } from "./FriendRequestDialog";
import { StoriesBar } from "./StoriesBar";
import { StoryComposer } from "./StoryComposer";
import { StoryViewer, type StorySnapshot } from "./StoryViewer";
import { NotesTray } from "./NotesTray";
import type { Json } from "@/integrations/supabase/types";
import { UserProfileSheet } from "./UserProfileSheet";
import { GroupCreateDialog } from "./GroupCreateDialog";
import { GroupSettingsSheet } from "./GroupSettingsSheet";
import { FriendsPanel } from "./FriendsPanel";
import { NotificationsBell } from "./NotificationsBell";
import { SavedMessagesSheet } from "./SavedMessagesSheet";
import { ForwardDialog, type ForwardTarget } from "./ForwardDialog";
import { PollBubble, type PollVote, parsePoll } from "./PollBubble";
import { ViewOnceBubble } from "./ViewOnceBubble";
import { ScheduleDialog } from "./ScheduleDialog";
import { MemoriesSheet } from "./MemoriesSheet";
import { PollBuilderDialog } from "./PollBuilderDialog";
import { useFriends } from "@/lib/friends";
import { GroupChat } from "./GroupChat";
import { playMessageSound, primeAudio } from "@/lib/sounds";
import {
  uploadToBucket,
  uploadToBucketWithProgress,
  compressImageForUpload,
  UploadCancelled,
  UploadRejected,
  formatLastSeen,
  getDeletedForMe,
  addDeletedForMe,
} from "@/lib/media-helpers";
import {
  uploadErrorMessage,
  sanitizeText,
  genericError,
  fullNameSchema,
  bioSchema,
  isSpotifyUrl,
} from "@/lib/security";
import { nameplateStyle } from "@/lib/shop";
import { fetchSpotifyMeta } from "@/lib/spotify";
import { translateChatDraft } from "@/lib/translation.functions";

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

/**
 * True when a message is nothing but emoji (incl. ZWJ sequences, skin tones,
 * variation selectors) — such messages render large, Telegram-style.
 */
function isEmojiOnly(text: string): boolean {
  const t = text.trim();
  if (!t || t.length > 16) return false;
  const withoutEmoji = t.replace(
    /(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}|[\u{1f3fb}-\u{1f3ff}]|\u200d|\ufe0f|\ufe0e|[\u{e0020}-\u{e007f}])+/gu,
    "",
  );
  return withoutEmoji === "" && /(?:\p{Extended_Pictographic}|\p{Emoji_Presentation})/u.test(t);
}

const QUICK_REACTIONS = ["❤️", "😂", "😮", "😢", "👍", "🔥"];
const EDIT_WINDOW_MS = 15 * 60 * 1000;
const MESSAGE_FETCH_LIMIT = 2500;
const ONLINE_STALE_MS = 60 * 1000;

interface Profile {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  is_online: boolean;
  last_seen: string;
  last_seen_visibility: string;
  read_receipts_enabled: boolean;
  friend_request_policy: string;
  auth_user_id: string | null;
  preferred_language: string;
  equipped_frame?: string | null;
  equipped_nameplate?: string | null;
  status?: string | null;
  status_emoji?: string | null;
}

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  is_read: boolean;
  read_at: string | null;
  edited_at: string | null;
  deleted_for_everyone: boolean;
  message_type: string; // text | image | voice | sticker
  media_url: string | null;
  reply_to_id: string | null;
  /** Snapshot of a replied status/story (renders as a quote in the bubble). */
  reply_story?: StorySnapshot | null;
  expires_at?: string | null;
}

interface Reaction {
  id: string;
  message_id: string;
  profile_id: string;
  emoji: string;
}

interface ChatRow {
  peer: Profile;
  last: Message;
  unread: number;
}

function formatTime(ts: string, lang: "en" | "ar") {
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

export function ChatLayout({ userId }: { userId: string }) {
  const initialConversationId = (useParams({ strict: false }) as { conversationId?: string })
    .conversationId;
  const { t, lang, theme, toggleTheme, setLang, chatThemeFor, setChatThemeFor } = usePerry();
  const translateDraft = useServerFn(translateChatDraft);
  const [wallpaperFor, setWallpaperFor] = useState<string | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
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
  const [peers, setPeers] = useState<Record<string, Profile>>({});
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [active, setActive] = useState<Profile | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [loadingChat, setLoadingChat] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [pendingCall, setPendingCall] = useState<{ peer: Profile; kind: "audio" | "video" } | null>(
    null,
  );
  const [callLogOpen, setCallLogOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [addStoryOpen, setAddStoryOpen] = useState(false);
  const [storyViewerPid, setStoryViewerPid] = useState<string | null>(null);
  const [storyOrder, setStoryOrder] = useState<string[]>([]);
  const [peerProfileId, setPeerProfileId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; scope: "me" | "all" } | null>(
    null,
  );
  const [deletedForMe, setDeletedForMe] = useState<Set<string>>(() => getDeletedForMe());
  const [onlineIds, setOnlineIds] = useState<Set<string>>(() => new Set());
  const [storyOwners, setStoryOwners] = useState<Set<string>>(() => new Set());
  const [seenStoryOwners, setSeenStoryOwners] = useState<Set<string>>(() => new Set());
  const [closeStoryOwners, setCloseStoryOwners] = useState<Set<string>>(() => new Set());
  const [blockedPeers, setBlockedPeers] = useState<Set<string>>(() => new Set());
  const [blockedByPeers, setBlockedByPeers] = useState<Set<string>>(() => new Set());
  const [confirmDeleteConv, setConfirmDeleteConv] = useState<Profile | null>(null);
  const [groups, setGroups] = useState<
    { id: string; name: string; avatar_url: string | null; description: string | null }[]
  >([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [groupCreateOpen, setGroupCreateOpen] = useState(false);
  const [groupSettingsId, setGroupSettingsId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [sidebarTab, setSidebarTab] = useState<"chats" | "requests" | "settings">("chats");
  const [requestTarget, setRequestTarget] = useState<Profile | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const viewOnceInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const activeRef = useRef<Profile | null>(null);
  const meRef = useRef<Profile | null>(null);
  const syncInFlightRef = useRef(false);
  const composerRef = useRef<ComposerHandle>(null);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  useEffect(() => {
    meRef.current = me;
  }, [me]);

  const friends = useFriends(me?.id ?? null, t);
  const typing = useTyping(me?.id, active?.id);

  // Unfriending closes the open conversation right away (history is kept).
  useEffect(() => {
    if (!friends.loaded || !active) return;
    if (!friends.friendIds.has(active.id)) setActive(null);
  }, [friends.loaded, friends.friendIds, active]);

  // The URL is authoritative; selection never writes back from an effect.
  const navigate = useNavigate();
  useEffect(() => {
    if (!me) return;
    let cancelled = false;
    setActive(null);
    setActiveGroupId(null);
    if (!initialConversationId) return;
    if (initialConversationId.startsWith("g:")) {
      setActiveGroupId(initialConversationId.slice(2));
      return;
    }
    setLoadingChat(true);
    void supabase
      .from("profiles")
      .select("*")
      .eq("id", initialConversationId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        if (data) {
          setActive(data as Profile);
          setPeers((prev) => ({ ...prev, [data.id]: data as Profile }));
        }
        setLoadingChat(false);
      });
    return () => {
      cancelled = true;
    };
  }, [me?.id, initialConversationId]);

  const hydrateChatState = useCallback(
    async (profileId: string, opts: { silent?: boolean } = {}) => {
      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      try {
        const { data: msgs, error: msgError } = await supabase
          .from("messages")
          .select("*")
          .or(`sender_id.eq.${profileId},receiver_id.eq.${profileId}`)
          .order("created_at", { ascending: false })
          .limit(MESSAGE_FETCH_LIMIT);
        if (msgError) throw msgError;

        const msgList = ((msgs ?? []) as Message[]).reverse();
        setMessages(msgList);

        const peerIds = new Set<string>();
        msgList.forEach((m) =>
          peerIds.add(m.sender_id === profileId ? m.receiver_id : m.sender_id),
        );

        if (peerIds.size) {
          const { data: profs, error: profError } = await supabase
            .from("profiles")
            .select("*")
            .in("id", Array.from(peerIds));
          if (profError) throw profError;
          const map: Record<string, Profile> = {};
          (profs ?? []).forEach((p) => (map[p.id] = p as Profile));
          setPeers(map);
        } else {
          setPeers({});
        }

        if (msgList.length) {
          const { data: rx, error: rxError } = await supabase
            .from("message_reactions")
            .select("*")
            .in(
              "message_id",
              msgList.map((m) => m.id),
            );
          if (rxError) throw rxError;
          setReactions((rx ?? []) as Reaction[]);
        } else {
          setReactions([]);
        }
      } catch (e: any) {
        if (!opts.silent) toast.error(e?.message || "Chat sync failed");
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [],
  );

  const touchPresence = useCallback(async (profileId: string, online: boolean) => {
    const now = new Date().toISOString();
    setMe((p) => (p && p.id === profileId ? { ...p, is_online: online, last_seen: now } : p));
    setPeers((prev) =>
      prev[profileId]
        ? { ...prev, [profileId]: { ...prev[profileId], is_online: online, last_seen: now } }
        : prev,
    );
    const { error } = await supabase
      .from("profiles")
      .update({ is_online: online, last_seen: now })
      .eq("id", profileId);
    if (error && online) toast.error(error.message);
  }, []);

  // Tick every 30s for relative "last seen" rendering
  useEffect(() => {
    const i = setInterval(() => setTick((x) => x + 1), 30000);
    return () => clearInterval(i);
  }, []);

  // Track which profiles currently have active stories + which are fully seen
  useEffect(() => {
    if (!me) return;
    const meId = me.id;
    let mounted = true;
    async function refresh() {
      const nowIso = new Date().toISOString();
      const { data: ss } = await supabase
        .from("stories")
        .select("id, profile_id, audience")
        .gt("expires_at", nowIso);
      if (!mounted || !ss) return;
      const byOwner = new Map<string, string[]>();
      ss.forEach((s: any) => {
        if (!byOwner.has(s.profile_id)) byOwner.set(s.profile_id, []);
        byOwner.get(s.profile_id)!.push(s.id);
      });
      setStoryOwners(new Set(byOwner.keys()));
      setCloseStoryOwners(
        new Set(ss.filter((s: any) => s.audience === "close").map((s: any) => s.profile_id)),
      );
      const { data: vs } = await supabase
        .from("story_views")
        .select("story_id")
        .eq("viewer_id", meId);
      const seenSet = new Set((vs ?? []).map((v: any) => v.story_id));
      const fullySeen = new Set<string>();
      byOwner.forEach((ids, owner) => {
        if (ids.every((id) => seenSet.has(id))) fullySeen.add(owner);
      });
      setSeenStoryOwners(fullySeen);
    }
    void refresh();
    const ch = supabase
      .channel("story-ring-tracker")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "stories" },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "story_views", filter: `viewer_id=eq.${meId}` },
        () => void refresh(),
      )
      .subscribe();
    return () => {
      mounted = false;
      supabase.removeChannel(ch);
    };
  }, [me?.id]);

  async function sendDirectMessage(
    receiverProfileId: string,
    text: string,
    story?: StorySnapshot | null,
  ) {
    if (!me || !text.trim()) return;
    await supabase.from("messages").insert({
      sender_id: me.id,
      receiver_id: receiverProfileId,
      content: text.trim(),
      message_type: "text",
      ...(story ? { reply_story: story as unknown as Json } : {}),
    });
  }

  function openPeerProfile(pid: string) {
    void navigate({ to: "/profile/$userId", params: { userId: pid } });
  }

  async function openChatById(pid: string) {
    if (!pid || pid === me?.id) return;
    setSidebarTab("chats");
    void navigate({ to: "/chat/$conversationId", params: { conversationId: pid } });
  }

  // Notifications permission
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission().catch(() => {});
      }
    }
  }, []);

  // Load self profile, messages, reactions
  useEffect(() => {
    let cancel = false;
    // Instant paint from the on-device cache — keyed by auth userId so it
    // works before (or without) any network fetch.
    setMessages((prev) => (prev.length ? prev : loadCachedMessages<Message>(userId, "dm", "all")));
    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.access_token) await supabase.realtime.setAuth(session.access_token);

      const { data: myProf, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("auth_user_id", userId)
        .maybeSingle();
      if (cancel) return;
      if (error) {
        toast.error(error.message);
        return;
      }
      if (!myProf) return;
      setMe(myProf as Profile);
      await hydrateChatState(myProf.id, { silent: true });
    })();
    return () => {
      cancel = true;
    };
  }, [hydrateChatState, userId]);

  // Keep the on-device message cache fresh (sends, realtime, deletes).
  useEffect(() => {
    if (!userId || !messages.length) return;
    saveCachedMessages(userId, "dm", "all", messages);
  }, [userId, messages]);

  // Presence: mark online + heartbeat last_seen
  useEffect(() => {
    if (!me) return;
    let mounted = true;
    void touchPresence(me.id, true);
    const heartbeat = setInterval(() => {
      if (mounted && !document.hidden) void touchPresence(me.id, true);
    }, 20000);
    const onVis = () => {
      void touchPresence(me.id, !document.hidden);
    };
    const onOnline = () => {
      void touchPresence(me.id, true);
    };
    const onOffline = () => {
      void touchPresence(me.id, false);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      mounted = false;
      clearInterval(heartbeat);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVis);
      void touchPresence(me.id, false);
    };
  }, [me?.id, touchPresence]);

  // Realtime channel
  useEffect(() => {
    if (!me) return;
    const ch = supabase
      .channel(`perry:${me.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        async (payload) => {
          const m = payload.new as Message;
          if (m.sender_id !== me.id && m.receiver_id !== me.id) return;
          // Skip my own outgoing — handled by send() return value (prevents dupes)
          if (m.sender_id === me.id) return;
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
          const peerId = m.sender_id;
          if (!peers[peerId]) {
            const { data } = await supabase
              .from("profiles")
              .select("*")
              .eq("id", peerId)
              .maybeSingle();
            if (data) setPeers((p) => ({ ...p, [peerId]: data as Profile }));
          }
          // Notifications & auto-read
          let peerProfile: Profile | undefined = peers[peerId];
          const activeNow = activeRef.current;
          if (activeNow && activeNow.id === peerId && !document.hidden) {
            // Mark as read immediately
            await supabase
              .from("messages")
              .update({
                is_read: true,
                ...(meRef.current?.read_receipts_enabled !== false
                  ? { read_at: new Date().toISOString() }
                  : {}),
              })
              .eq("id", m.id);
          } else {
            // Play in-app notification sound
            try {
              playMessageSound();
            } catch {
              /* swallow */
            }
            if (!peerProfile) {
              const { data } = await supabase
                .from("profiles")
                .select("*")
                .eq("id", peerId)
                .maybeSingle();
              const fetchedPeer = data ? (data as Profile) : undefined;
              peerProfile = fetchedPeer;
              if (fetchedPeer) setPeers((p) => ({ ...p, [peerId]: fetchedPeer }));
            }
            if (
              typeof window !== "undefined" &&
              "Notification" in window &&
              Notification.permission === "granted"
            ) {
              try {
                new Notification(`${t("newMessageFrom")} ${peerProfile?.full_name ?? ""}`.trim(), {
                  body:
                    m.message_type === "text" || m.message_type === "sticker"
                      ? (m.content.startsWith(STICKER_PREFIX)
                          ? m.content.slice(STICKER_PREFIX.length)
                          : m.content
                        ).slice(0, 120)
                      : m.message_type === "image"
                        ? "📷"
                        : m.message_type === "video"
                          ? "🎬"
                          : m.message_type === "audio"
                            ? "🎵"
                            : m.message_type === "gif"
                              ? "GIF"
                              : m.message_type === "file"
                                ? `📎 ${m.content || "file"}`
                                : "🎙️",
                  tag: m.id,
                  icon: /^https?:\/\//i.test(peerProfile?.avatar_url ?? "")
                    ? (peerProfile?.avatar_url as string)
                    : undefined,
                });
              } catch {
                /* ignore */
              }
            }
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages" },
        (payload) => {
          const m = payload.new as Message;
          if (m.sender_id !== me.id && m.receiver_id !== me.id) return;
          setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, ...m } : x)));
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "messages" },
        (payload) => {
          const m = payload.old as Message;
          setMessages((prev) => prev.filter((x) => x.id !== m.id));
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "message_reactions" },
        (payload) => {
          const r = payload.new as Reaction;
          setReactions((prev) => (prev.some((x) => x.id === r.id) ? prev : [...prev, r]));
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "message_reactions" },
        (payload) => {
          const r = payload.old as Reaction;
          setReactions((prev) => prev.filter((x) => x.id !== r.id));
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "profiles" },
        (payload) => {
          const p = payload.new as Profile;
          setPeers((prev) => (prev[p.id] ? { ...prev, [p.id]: p } : prev));
          if (meRef.current && p.id === meRef.current.id) setMe(p);
          if (activeRef.current && p.id === activeRef.current.id) setActive(p);
        },
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          void hydrateChatState(me.id, { silent: true });
        }
      });
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrateChatState, me]);

  // Realtime presence gives instant online/offline while DB last_seen remains the fallback.
  useEffect(() => {
    if (!me) return;
    const presence = supabase.channel("perry-presence", {
      config: { presence: { key: me.id } },
    });

    presence
      .on("presence", { event: "sync" }, () => {
        setOnlineIds(new Set(Object.keys(presence.presenceState())));
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void presence.track({ profile_id: me.id, online_at: new Date().toISOString() });
        }
      });

    return () => {
      supabase.removeChannel(presence);
    };
  }, [me?.id]);

  useEffect(() => {
    if (!me) return;
    const syncNow = () => {
      void hydrateChatState(me.id, { silent: true });
    };
    const interval = window.setInterval(syncNow, 12000);
    window.addEventListener("focus", syncNow);
    document.addEventListener("visibilitychange", syncNow);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", syncNow);
      document.removeEventListener("visibilitychange", syncNow);
    };
  }, [hydrateChatState, me?.id]);

  // Load block lists + subscribe
  useEffect(() => {
    if (!me) return;
    const meId = me.id;
    let mounted = true;
    async function refresh() {
      const [{ data: outgoing }, { data: incoming }] = await Promise.all([
        supabase.from("blocked_users").select("blocked_id").eq("blocker_id", meId),
        supabase.from("blocked_users").select("blocker_id").eq("blocked_id", meId),
      ]);
      if (!mounted) return;
      setBlockedPeers(new Set((outgoing || []).map((r: any) => r.blocked_id)));
      setBlockedByPeers(new Set((incoming || []).map((r: any) => r.blocker_id)));
    }
    void refresh();
    const ch = supabase
      .channel(`perry-blocks:${meId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "blocked_users" },
        () => void refresh(),
      )
      .subscribe();
    return () => {
      mounted = false;
      supabase.removeChannel(ch);
    };
  }, [me?.id]);

  async function toggleBlockPeer(peer: Profile) {
    if (!me) return;
    if (blockedPeers.has(peer.id)) {
      const { error } = await supabase
        .from("blocked_users")
        .delete()
        .eq("blocker_id", me.id)
        .eq("blocked_id", peer.id);
      if (error) {
        toast.error(error.message);
        return;
      }
      setBlockedPeers((s) => {
        const n = new Set(s);
        n.delete(peer.id);
        return n;
      });
      toast.success("✓");
    } else {
      const { error } = await supabase
        .from("blocked_users")
        .insert({ blocker_id: me.id, blocked_id: peer.id });
      if (error) {
        toast.error(error.message);
        return;
      }
      setBlockedPeers((s) => new Set(s).add(peer.id));
      toast.success("✓");
    }
  }

  async function deleteConversationWith(peer: Profile) {
    if (!me) return;
    const ids = messages
      .filter(
        (m) =>
          (m.sender_id === me.id && m.receiver_id === peer.id) ||
          (m.sender_id === peer.id && m.receiver_id === me.id),
      )
      .map((m) => m.id);
    ids.forEach(addDeletedForMe);
    setDeletedForMe((s) => {
      const n = new Set(s);
      ids.forEach((i) => n.add(i));
      return n;
    });
    // Also delete server-side messages I sent
    const mine = messages
      .filter((m) => m.sender_id === me.id && m.receiver_id === peer.id)
      .map((m) => m.id);
    if (mine.length) {
      await supabase.from("messages").delete().in("id", mine);
    }
    if (activeRef.current?.id === peer.id) setActive(null);
    toast.success("✓");
  }

  // Join via invite link (?join=CODE) — strips the param, then joins once.
  useEffect(() => {
    if (!me) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("join");
    if (!code) return;
    params.delete("join");
    const qs = params.toString();
    window.history.replaceState(
      null,
      "",
      window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash,
    );
    void (async () => {
      // Server-side validation: join_group_by_invite proves knowledge of the
      // code before inserting (RLS no longer has a self-join escape hatch).
      const { data: gid, error } = await supabase.rpc("join_group_by_invite", {
        _code: code,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      if (!gid) {
        toast.error(t("inviteInvalid"));
        return;
      }
      toast.success(t("joinedGroup"));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]);

  // Load groups + subscribe
  useEffect(() => {
    if (!me) return;
    const meId = me.id;
    let mounted = true;
    async function refresh() {
      const { data: myMem } = await supabase
        .from("group_members")
        .select("group_id")
        .eq("profile_id", meId);
      const ids = ((myMem || []) as any[]).map((r) => r.group_id);
      if (!ids.length) {
        if (mounted) setGroups([]);
        return;
      }
      const { data: gs } = await supabase
        .from("groups")
        .select("id, name, avatar_url, description")
        .in("id", ids);
      if (mounted) setGroups((gs || []) as any[]);
    }
    void refresh();
    const ch = supabase
      .channel(`perry-groups:${meId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "group_members", filter: `profile_id=eq.${meId}` },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "groups" },
        () => void refresh(),
      )
      .subscribe();
    return () => {
      mounted = false;
      supabase.removeChannel(ch);
    };
  }, [me?.id]);

  // Search users (debounced)
  useEffect(() => {
    const q = search.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const tm = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .or(`username.ilike.%${q}%,full_name.ilike.%${q}%`)
        .limit(15);
      setSearchResults(
        ((data ?? []) as Profile[]).filter((p) => p.id !== me?.id && !blockedPeers.has(p.id)),
      );
    }, 200);
    return () => clearTimeout(tm);
  }, [search, me?.id, blockedPeers]);

  // Auto-scroll: instant jump on chat switch; smooth only when user is near bottom
  const nearBottomRef = useRef(true);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
      nearBottomRef.current = dist < 120;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [active?.id]);

  // Instant scroll when switching chats
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !active) return;
    nearBottomRef.current = true;
    const jump = () => {
      el.scrollTop = el.scrollHeight;
    };
    jump();
    requestAnimationFrame(() => {
      jump();
      requestAnimationFrame(jump);
    });
    // Keep glued to bottom while images/videos load and grow the list
    const ro = new ResizeObserver(() => {
      if (nearBottomRef.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    Array.from(el.querySelectorAll("img, video")).forEach((node) => {
      node.addEventListener("load", jump, { once: true } as any);
      node.addEventListener("loadedmetadata", jump, { once: true } as any);
    });
    const t1 = setTimeout(jump, 150);
    const t2 = setTimeout(jump, 500);
    const t3 = setTimeout(jump, 1200);
    return () => {
      ro.disconnect();
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [active?.id]);

  // Smooth scroll on new active-message arrival only if user is near bottom
  const lastMsgCountRef = useRef(0);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const count = messages.filter(
      (m) =>
        active &&
        me &&
        ((m.sender_id === me.id && m.receiver_id === active.id) ||
          (m.sender_id === active.id && m.receiver_id === me.id)),
    ).length;
    if (count > lastMsgCountRef.current && nearBottomRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
    lastMsgCountRef.current = count;
  }, [messages, active?.id, me?.id]);

  const chatRows = useMemo<ChatRow[]>(() => {
    if (!me) return [];
    const byPeer = new Map<string, Message[]>();
    for (const m of messages) {
      if (deletedForMe.has(m.id)) continue;
      const peerId = m.sender_id === me.id ? m.receiver_id : m.sender_id;
      if (blockedPeers.has(peerId)) continue;
      // Conversations are only listed between current friends. History stays
      // intact in the database and reappears if the friendship is restored.
      if (!friends.friendIds.has(peerId)) continue;
      if (!byPeer.has(peerId)) byPeer.set(peerId, []);
      byPeer.get(peerId)!.push(m);
    }
    const rows: ChatRow[] = [];
    byPeer.forEach((list, peerId) => {
      const peer = peers[peerId];
      if (!peer) return;
      const last = list[list.length - 1];
      const unread = list.filter((m) => m.receiver_id === me.id && !m.is_read).length;
      rows.push({ peer, last, unread });
    });
    rows.sort((a, b) => +new Date(b.last.created_at) - +new Date(a.last.created_at));
    return rows;
  }, [me, messages, peers, deletedForMe, blockedPeers, friends.friendIds]);

  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatQuery, setChatQuery] = useState("");
  useEffect(() => {
    setChatSearchOpen(false);
    setChatQuery("");
  }, [active?.id]);

  const activeMessages = useMemo(() => {
    if (!me || !active) return [];
    const q = chatQuery.trim().toLowerCase();
    return messages.filter(
      (m) =>
        !deletedForMe.has(m.id) &&
        ((m.sender_id === me.id && m.receiver_id === active.id) ||
          (m.sender_id === active.id && m.receiver_id === me.id)) &&
        (!q ||
          (m.message_type === "text" &&
            !m.deleted_for_everyone &&
            m.content.toLowerCase().includes(q))),
    );
  }, [messages, me, active, deletedForMe, chatQuery]);

  // Pinned messages (max 3 per 1:1 conversation, enforced server-side)
  const [pinIds, setPinIds] = useState<string[]>([]);
  const pairKey = me && active ? [me.id, active.id].sort().join(":") : null;
  const loadPins = useCallback(async () => {
    if (!pairKey) {
      setPinIds([]);
      return;
    }
    const { data } = await supabase
      .from("message_pins")
      .select("message_id")
      .eq("pair_key", pairKey)
      .order("created_at");
    setPinIds((data ?? []).map((r) => r.message_id));
  }, [pairKey]);
  useEffect(() => {
    void loadPins();
    if (!pairKey) return;
    const ch = supabase
      .channel(`pins-${pairKey}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "message_pins" },
        () => void loadPins(),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "poll_votes" }, () => {
        const ids = messages.filter((m) => m.message_type === "poll").map((m) => m.id);
        void fetchPollVotes(ids);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "view_once_views" }, () => {
        const ids = messages.filter((m) => m.message_type === "view_once").map((m) => m.id);
        void fetchViewedOnce(ids);
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [pairKey, loadPins]);

  // Disappearing messages: shared per-pair timer (0 off | 1 | 24 | 168h).
  const [disappearHours, setDisappearHours] = useState(0);
  useEffect(() => {
    if (!pairKey) {
      setDisappearHours(0);
      return;
    }
    let cancelled = false;
    void supabase
      .from("chat_settings")
      .select("disappearing_hours")
      .eq("pair_key", pairKey)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setDisappearHours(data?.disappearing_hours ?? 0);
      });
    // Purge expired rows I'm part of (server already hides them from SELECT).
    if (me) {
      void supabase
        .from("messages")
        .delete()
        .or(`sender_id.eq.${me.id},receiver_id.eq.${me.id}`)
        .lt("expires_at", new Date().toISOString());
    }
    return () => {
      cancelled = true;
    };
  }, [pairKey]);
  useEffect(() => {
    const iv = setInterval(() => {
      const now = Date.now();
      setMessages((prev) =>
        prev.filter((m) => !m.expires_at || new Date(m.expires_at).getTime() > now),
      );
    }, 30_000);
    return () => clearInterval(iv);
  }, []);
  function disappearLabel(h: number, ar: boolean) {
    if (h === 0) return ar ? "معطّل" : "Off";
    if (h === 1) return ar ? "ساعة" : "1h";
    if (h === 24) return ar ? "٢٤ ساعة" : "24h";
    return ar ? "٧ أيام" : "7d";
  }
  function cycleDisappear() {
    if (!pairKey || !me) return;
    const next =
      disappearHours === 0 ? 1 : disappearHours === 1 ? 24 : disappearHours === 24 ? 168 : 0;
    void supabase
      .from("chat_settings")
      .upsert(
        {
          pair_key: pairKey,
          disappearing_hours: next,
          updated_by: me.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "pair_key" },
      )
      .then(({ error }) => {
        if (error) {
          toast.error(error.message);
          return;
        }
        setDisappearHours(next);
        toast.success(`${t("disappear")}: ${disappearLabel(next, lang === "ar")}`);
      });
  }

  // Scheduled messages: dispatch catch-up (pg_cron does the same server-side).
  const [schedOpen, setSchedOpen] = useState(false);
  const [memoriesOpen, setMemoriesOpen] = useState(false);
  useEffect(() => {
    const dispatch = () => void supabase.rpc("dispatch_scheduled_messages");
    dispatch();
    const iv = setInterval(dispatch, 60_000);
    return () => clearInterval(iv);
  }, []);

  // Custom emoji (my uploads, usable as reactions).
  const [myEmoji, setMyEmoji] = useState<string[]>([]);
  useEffect(() => {
    if (!me) return;
    void supabase
      .from("custom_emoji")
      .select("url")
      .eq("profile_id", me.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setMyEmoji(data.map((r) => r.url));
      });
  }, [me]);

  // Saved messages (personal bookmark list).
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [savedOpen, setSavedOpen] = useState(false);
  async function loadSaved() {
    const { data } = await supabase
      .from("saved_messages")
      .select("message_id")
      .eq("profile_id", me!.id)
      .order("created_at", { ascending: false });
    setSavedIds((data ?? []).map((r) => r.message_id));
  }
  useEffect(() => {
    if (me) void loadSaved();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]);
  async function toggleSaveMsg(id: string) {
    const ar = lang === "ar";
    if (savedIds.includes(id)) {
      const { error } = await supabase.from("saved_messages").delete().eq("message_id", id);
      if (error) {
        toast.error(ar ? "تعذّر الحذف" : "Couldn't remove");
        return;
      }
    } else {
      const { error } = await supabase
        .from("saved_messages")
        .insert({ message_id: id, profile_id: me!.id });
      if (error) {
        toast.error(
          error.message.includes("limit")
            ? ar
              ? "الحد الأقصى 50 رسالة محفوظة"
              : "You can save up to 50 messages"
            : error.message,
        );
        return;
      }
    }
    void loadSaved();
  }

  // Forward a message to another friend (DM → DM).
  const [forwardMsg, setForwardMsg] = useState<Message | null>(null);
  const [friendProfiles, setFriendProfiles] = useState<
    Pick<Profile, "id" | "full_name" | "username" | "avatar_url">[]
  >([]);
  useEffect(() => {
    if (!me) return;
    const ids = Array.from(friends.friendIds);
    if (!ids.length) {
      setFriendProfiles([]);
      return;
    }
    let cancelled = false;
    void supabase
      .from("profiles")
      .select("id, full_name, username, avatar_url")
      .in("id", ids)
      .then(({ data }) => {
        if (!cancelled && data) setFriendProfiles(data);
      });
    return () => {
      cancelled = true;
    };
  }, [me, friends.friendIds]);
  const forwardTargets = useMemo<ForwardTarget[]>(
    () =>
      friendProfiles
        .filter((p) => p.id !== me?.id)
        .map((p) => ({
          id: p.id,
          full_name: p.full_name,
          username: p.username,
          avatar_url: p.avatar_url,
        })),
    [friendProfiles, me?.id],
  );
  async function forwardMessageTo(peerId: string) {
    const m = forwardMsg;
    if (!m || !me) return;
    const { error } = await supabase.from("messages").insert({
      sender_id: me.id,
      receiver_id: peerId,
      content: m.content,
      message_type: m.message_type,
      media_url: m.media_url,
      reply_to_id: null,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setForwardMsg(null);
    toast.success(t("forwarded"));
  }

  // Polls: votes for polls in the active conversation.
  const [pollVotes, setPollVotes] = useState<PollVote[]>([]);
  const [pollBuilderOpen, setPollBuilderOpen] = useState(false);
  async function fetchPollVotes(ids: string[]) {
    if (!ids.length) {
      setPollVotes([]);
      return;
    }
    const { data } = await supabase
      .from("poll_votes")
      .select("message_id, profile_id, option_index")
      .in("message_id", ids);
    if (data) setPollVotes(data);
  }
  useEffect(() => {
    const ids = messages.filter((m) => m.message_type === "poll").map((m) => m.id);
    void fetchPollVotes(ids);
  }, [messages]);
  // View-once: which view_once messages in this conversation were opened.
  const [viewedOnce, setViewedOnce] = useState<Set<string>>(new Set());
  async function fetchViewedOnce(ids: string[]) {
    if (!ids.length) {
      setViewedOnce(new Set());
      return;
    }
    const { data } = await supabase
      .from("view_once_views")
      .select("message_id")
      .in("message_id", ids);
    if (data) setViewedOnce(new Set(data.map((r) => r.message_id)));
  }
  useEffect(() => {
    const ids = messages.filter((m) => m.message_type === "view_once").map((m) => m.id);
    void fetchViewedOnce(ids);
  }, [messages]);
  async function openViewOnce(messageId: string) {
    const { error } = await supabase.from("view_once_views").insert({ message_id: messageId });
    if (error && !error.message.toLowerCase().includes("duplicate")) {
      toast.error(error.message);
      return;
    }
    setViewedOnce((prev) => new Set(prev).add(messageId));
  }

  async function votePoll(messageId: string, optionIndex: number) {
    if (!me) return;
    const { error } = await supabase
      .from("poll_votes")
      .upsert(
        { message_id: messageId, profile_id: me.id, option_index: optionIndex },
        { onConflict: "message_id,profile_id" },
      );
    if (error) {
      toast.error(error.message);
      return;
    }
    const ids = messages.filter((m) => m.message_type === "poll").map((m) => m.id);
    void fetchPollVotes(ids);
  }
  async function sendPoll(poll: { q: string; o: string[] }) {
    setPollBuilderOpen(false);
    void sendMessage({ content: JSON.stringify(poll), type: "poll" });
  }

  async function togglePinMsg(id: string) {
    const ar = lang === "ar";
    if (pinIds.includes(id)) {
      const { error } = await supabase.from("message_pins").delete().eq("message_id", id);
      if (error) {
        toast.error(ar ? "تعذّر إلغاء التثبيت" : "Couldn't unpin");
        return;
      }
    } else {
      if (pinIds.length >= 3) {
        toast.error(ar ? "يمكنك تثبيت 3 رسائل كحد أقصى" : "You can pin up to 3 messages");
        return;
      }
      const { error } = await supabase
        .from("message_pins")
        .insert({ message_id: id, pair_key: "", pinned_by: me!.id });
      if (error) {
        toast.error(
          error.message.includes("pin_limit")
            ? ar
              ? "يمكنك تثبيت 3 رسائل كحد أقصى"
              : "You can pin up to 3 messages"
            : ar
              ? "تعذّر التثبيت"
              : "Couldn't pin",
        );
        return;
      }
    }
    void loadPins();
  }
  const pinnedMsgs = pinIds
    .map((id) => messages.find((m) => m.id === id))
    .filter(Boolean) as Message[];

  const reactionsByMessage = useMemo(() => {
    const map = new Map<string, Reaction[]>();
    for (const r of reactions) {
      if (!map.has(r.message_id)) map.set(r.message_id, []);
      map.get(r.message_id)!.push(r);
    }
    return map;
  }, [reactions]);

  const canSeePresence = useCallback(
    (p: Profile) => {
      if (meRef.current && p.id === meRef.current.id) return true;
      const v = p.last_seen_visibility ?? "everyone";
      if (v === "everyone") return true;
      if (v === "nobody") return false;
      return friends.friendIds.has(p.id); // "contacts"
    },
    [friends.friendIds],
  );

  const isProfileOnline = useCallback(
    (p: Profile) => {
      if (!canSeePresence(p)) return false;
      const lastSeenFresh = Date.now() - new Date(p.last_seen).getTime() < ONLINE_STALE_MS;
      return onlineIds.has(p.id) || (p.is_online && lastSeenFresh);
    },
    [canSeePresence, onlineIds, tick],
  );

  useEffect(() => {
    if (!me || !active || document.hidden) return;
    const unreadIds = activeMessages
      .filter((m) => m.sender_id === active.id && m.receiver_id === me.id && !m.is_read)
      .map((m) => m.id);
    if (!unreadIds.length) return;
    const now = new Date().toISOString();
    const receiptsOn = me?.read_receipts_enabled !== false;
    setMessages((prev) =>
      prev.map((m) =>
        unreadIds.includes(m.id)
          ? { ...m, is_read: true, read_at: receiptsOn ? now : m.read_at }
          : m,
      ),
    );
    void supabase
      .from("messages")
      .update(receiptsOn ? { is_read: true, read_at: now } : { is_read: true })
      .in("id", unreadIds);
  }, [active?.id, activeMessages, me?.id, me?.read_receipts_enabled]);

  async function openChat(peer: Profile) {
    setSearch("");
    setSearchResults([]);
    await navigate({ to: "/chat/$conversationId", params: { conversationId: peer.id } });
  }

  async function sendMessage(opts: {
    content?: string;
    type?:
      | "text"
      | "image"
      | "voice"
      | "sticker"
      | "video"
      | "audio"
      | "file"
      | "gif"
      | "poll"
      | "view_once";
    mediaUrl?: string | null;
    replyToId?: string | null;
  }) {
    const { type = "text", mediaUrl = null, replyToId = null } = opts;
    const content = sanitizeText(opts.content ?? "", 4000);
    if (!me || !active) return;
    if (type === "text" && !content.trim()) return;
    const tmpId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const optimistic: Message = {
      id: tmpId,
      sender_id: me.id,
      receiver_id: active.id,
      content,
      created_at: new Date().toISOString(),
      is_read: false,
      read_at: null,
      edited_at: null,
      deleted_for_everyone: false,
      message_type: type,
      media_url: mediaUrl,
      reply_to_id: replyToId,
    };
    setMessages((prev) => [...prev, optimistic]);
    const { data, error } = await supabase
      .from("messages")
      .insert({
        sender_id: me.id,
        receiver_id: active.id,
        content,
        message_type: type,
        media_url: mediaUrl,
        reply_to_id: replyToId,
        expires_at:
          disappearHours > 0
            ? new Date(Date.now() + disappearHours * 3_600_000).toISOString()
            : null,
      })
      .select()
      .single();
    if (error) {
      toast.error(error.message);
      setMessages((prev) => prev.filter((m) => m.id !== tmpId));
      return;
    }
    setMessages((prev) => {
      // Replace tmp; dedupe if realtime already inserted real one
      const real = data as Message;
      const withoutTmp = prev.filter((m) => m.id !== tmpId);
      if (withoutTmp.some((m) => m.id === real.id)) return withoutTmp;
      return [...withoutTmp, real];
    });
  }

  function handleComposerSend(raw: string) {
    if (editingId) {
      const txt = raw.trim();
      if (!txt) return;
      void supabase
        .from("messages")
        .update({ content: txt, edited_at: new Date().toISOString() })
        .eq("id", editingId)
        .then(({ error }) => {
          if (error) {
            toast.error(error.message);
            return;
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === editingId ? { ...m, content: txt, edited_at: new Date().toISOString() } : m,
            ),
          );
          setEditingId(null);
          composerRef.current?.clear();
        });
    } else {
      const replyId = replyingTo?.id ?? null;
      setReplyingTo(null);
      void sendMessage({ content: raw, replyToId: replyId });
    }
  }

  async function handleTranslateDraft(text: string): Promise<string | null> {
    if (!active) return null;
    try {
      const result = await translateDraft({ data: { text, recipientProfileId: active.id } });
      if (result.ok) return result.text;

      const message =
        result.code === "rate_limited"
          ? lang === "ar"
            ? "طلبات ترجمة كثيرة؛ جرّب بعد قليل."
            : "Too many translation requests. Try again shortly."
          : result.code === "payment_required"
            ? lang === "ar"
              ? "الترجمة غير متاحة حاليًا؛ حاول لاحقًا."
              : "Translation is unavailable right now. Try again later."
            : lang === "ar"
              ? "تعذرت الترجمة. النص الأصلي لم يتغير."
              : "Couldn't translate. Your original text is unchanged.";
      toast.error(message);
      return null;
    } catch {
      toast.error(
        lang === "ar"
          ? "تعذرت الترجمة. النص الأصلي لم يتغير."
          : "Couldn't translate. Your original text is unchanged.",
      );
      return null;
    }
  }

  async function toggleReaction(messageId: string, emoji: string) {
    if (!me) return;
    const existing = reactions.find(
      (r) => r.message_id === messageId && r.profile_id === me.id && r.emoji === emoji,
    );
    if (existing) {
      setReactions((prev) => prev.filter((r) => r.id !== existing.id));
      await supabase.from("message_reactions").delete().eq("id", existing.id);
    } else {
      const { data, error } = await supabase
        .from("message_reactions")
        .insert({ message_id: messageId, profile_id: me.id, emoji })
        .select()
        .single();
      if (error) {
        toast.error(error.message);
        return;
      }
      setReactions((prev) =>
        prev.some((r) => r.id === (data as Reaction).id) ? prev : [...prev, data as Reaction],
      );
    }
  }

  function deleteForMe(id: string) {
    addDeletedForMe(id);
    setDeletedForMe((s) => new Set(s).add(id));
  }
  async function deleteForEveryone(id: string) {
    const { error } = await supabase.from("messages").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setMessages((prev) => prev.filter((m) => m.id !== id));
  }

  const [pendingUploads, setPendingUploads] = useState<
    Array<{
      id: string;
      kind: string;
      preview: string | null;
      name: string;
      pct: number;
      abort: () => void;
    }>
  >([]);

  function cancelPendingUpload(id: string) {
    setPendingUploads((prev) => {
      const p = prev.find((x) => x.id === id);
      p?.abort();
      if (p?.preview) URL.revokeObjectURL(p.preview);
      return prev.filter((x) => x.id !== id);
    });
  }

  async function handleMediaPick(
    file: File,
    kind: "image" | "video" | "audio" | "file" | "view_once",
  ) {
    if (!me || !userId) return;
    let upId: string | null = null;
    let upPreview: string | null = null;
    try {
      // Compress photos before upload — the single biggest perceived-speed win.
      const uploadFile =
        kind === "image" || kind === "view_once" ? await compressImageForUpload(file) : file;
      const ext = (uploadFile.name.split(".").pop() || "bin").toLowerCase();
      const prefix =
        kind === "image" || kind === "view_once"
          ? "img"
          : kind === "video"
            ? "vid"
            : kind === "audio"
              ? "aud"
              : "file";
      const id = `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const preview = uploadFile.type.startsWith("image/") ? URL.createObjectURL(uploadFile) : null;
      upId = id;
      upPreview = preview;
      const { promise, abort } = uploadToBucketWithProgress(
        userId,
        uploadFile,
        ext,
        prefix,
        kind === "view_once" ? "image" : kind,
        (pct) => setPendingUploads((prev) => prev.map((p) => (p.id === id ? { ...p, pct } : p))),
      );
      setPendingUploads((prev) => [
        ...prev,
        { id, kind, preview, name: uploadFile.name, pct: 0, abort },
      ]);
      const { url } = await promise;
      // for files, encode original filename in content
      const content = kind === "file" ? sanitizeText(uploadFile.name, 120) : "";
      await sendMessage({ type: kind, mediaUrl: url, content });
    } catch (e: any) {
      if (e instanceof UploadCancelled) return;
      toast.error(
        e instanceof UploadRejected ? uploadErrorMessage(e.reason, lang, kind) : genericError(lang),
      );
    } finally {
      if (upPreview) URL.revokeObjectURL(upPreview);
      if (upId) setPendingUploads((prev) => prev.filter((p) => p.id !== upId));
    }
  }

  // Voice recording
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<number | null>(null);

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("Microphone not available");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      recorderRef.current = mr;
      recChunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) recChunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recChunksRef.current, { type: "audio/webm" });
        try {
          const { url } = await uploadToBucket(userId, blob, "webm", "voice", "voice");
          await sendMessage({ type: "voice", mediaUrl: url, content: "" });
        } catch (e: any) {
          toast.error(e?.message || "Upload failed");
        }
      };
      mr.start();
      setRecording(true);
      setRecSeconds(0);
      recTimerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch (e: any) {
      toast.error(e?.message || "Mic permission denied");
    }
  }
  function stopRecording(cancel = false) {
    const mr = recorderRef.current;
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    setRecording(false);
    if (!mr) return;
    if (cancel) {
      mr.ondataavailable = null as any;
      mr.onstop = () => mr.stream?.getTracks().forEach((t) => t.stop());
    }
    if (mr.state !== "inactive") mr.stop();
    recorderRef.current = null;
  }

  async function signOut() {
    if (me) {
      await supabase
        .from("profiles")
        .update({ is_online: false, last_seen: new Date().toISOString() })
        .eq("id", me.id);
    }
    await supabase.auth.signOut();
  }

  if (!me) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const activeOnline = active ? isProfileOnline(active) : false;

  return (
    <div className="app-root flex h-[100dvh] w-full overflow-hidden text-foreground">
      {/* Sidebar */}
      <aside
        className={cn(
          "glass-panel flex h-full w-full flex-col md:my-3 md:ms-3 md:w-[352px] md:shrink-0 md:rounded-3xl",
          (active || activeGroupId) && "hidden md:flex",
        )}
      >
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          {/* Account menu: avatar opens every account-level action (reorganized
              from8 crowded toolbar icons into one animated dropdown). */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={lang === "ar" ? "القائمة" : "Menu"}
                className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <PerryAvatar
                  name={me.full_name}
                  avatarUrl={me.avatar_url}
                  size="sm"
                  frame={me.equipped_frame}
                />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
              <DropdownMenuLabel className="font-normal">
                <div className="truncate text-sm font-semibold">{me.full_name}</div>
                {me.status || me.status_emoji ? (
                  <div className="truncate text-[11px] font-medium text-primary/90">
                    {renderEmojiText(
                      `${me.status_emoji ?? ""} ${me.status ?? ""}`.trim(),
                      EMOJI_SM,
                    )}
                  </div>
                ) : (
                  <div className="truncate text-xs text-muted-foreground">@{me.username}</div>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/profile/$userId" params={{ userId: me.id }}>
                  <User className="h-4 w-4" />
                  {t("profile")}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/settings">
                  <SettingsIcon className="h-4 w-4" />
                  {t("settings")}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/settings">
                  <Smile className="h-4 w-4" />
                  {t("status")}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setSavedOpen(true)}>
                <Bookmark className="h-4 w-4" />
                {t("savedMessages")}
                {savedIds.length > 0 && (
                  <span className="ms-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                    {savedIds.length > 9 ? "9+" : savedIds.length}
                  </span>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setMemoriesOpen(true)}>
                <History className="h-4 w-4" />
                {t("memories")}
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  primeAudio();
                  setCallLogOpen(true);
                }}
              >
                <PhoneCall className="h-4 w-4" />
                {t("callHistory")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setGroupCreateOpen(true)}>
                <UsersRound className="h-4 w-4" />
                {t("newGroup")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={toggleTheme}>
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {lang === "ar"
                  ? theme === "dark"
                    ? "الوضع الفاتح"
                    : "الوضع الداكن"
                  : theme === "dark"
                    ? "Light mode"
                    : "Dark mode"}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setLang(lang === "en" ? "ar" : "en")}>
                <Languages className="h-4 w-4" />
                {lang === "ar" ? "English" : "العربية"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={signOut}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="h-4 w-4" />
                {t("signOut")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{me.full_name}</div>
            {me.status || me.status_emoji ? (
              <div className="truncate text-[11px] font-medium text-primary/90">
                {renderEmojiText(`${me.status_emoji ?? ""} ${me.status ?? ""}`.trim(), EMOJI_SM)}
              </div>
            ) : (
              <div className="truncate text-xs text-muted-foreground">@{me.username}</div>
            )}
          </div>
          <MemoriesSheet
            open={memoriesOpen}
            onOpenChange={setMemoriesOpen}
            t={t}
            lang={lang}
            onOpenChat={(pid) => void openChatById(pid)}
          />
          <SavedMessagesSheet
            open={savedOpen}
            onOpenChange={setSavedOpen}
            t={t}
            lang={lang}
            meId={me.id}
            onOpenChat={(pid) => void openChatById(pid)}
          />
          <ForwardDialog
            open={!!forwardMsg}
            onOpenChange={(b) => {
              if (!b) setForwardMsg(null);
            }}
            t={t}
            lang={lang}
            targets={forwardTargets}
            onForward={(pid) => void forwardMessageTo(pid)}
          />
          <PollBuilderDialog
            open={pollBuilderOpen}
            onOpenChange={setPollBuilderOpen}
            t={t}
            lang={lang}
            onCreate={(p) => void sendPoll(p)}
          />
          <ScheduleDialog
            open={schedOpen}
            onOpenChange={setSchedOpen}
            t={t}
            lang={lang}
            meId={me.id}
            peerId={active?.id ?? ""}
          />
          <NotificationsBell
            meId={me.id}
            t={t}
            lang={lang}
            onOpenFriends={() => setSidebarTab("requests")}
          />
        </div>

        <div className="px-3 py-3">
          <Link
            to="/search"
            className="gloss mb-2 flex items-center justify-center gap-2 rounded-full border-0 bg-gradient-to-r from-primary to-pink-600 py-1.5 text-xs font-semibold text-primary-foreground shadow-[0_4px_14px_color-mix(in_oklab,var(--primary)_35%,transparent)] transition-opacity hover:opacity-90"
          >
            <Search className="h-3.5 w-3.5" />
            {lang === "ar" ? "اكتشف أشخاص جدد" : "Find new people"}
          </Link>
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("searchUsers")}
              className="h-10 rounded-full ps-9 focus-visible:ring-2 focus-visible:ring-primary/50"
            />
          </div>
        </div>

        <StoriesBar
          me={me}
          peers={peers as any}
          closeFriendOwners={friends.closeFriends}
          onAdd={() => setAddStoryOpen(true)}
          onOpen={(pid, order) => {
            setStoryOrder(order);
            setStoryViewerPid(pid);
          }}
          t={t}
        />

        <NotesTray
          me={me}
          peers={peers as any}
          onOpenChat={(pid) => void openChatById(pid)}
          lang={lang}
        />

        <div className="flex gap-2 px-3 pb-2">
          {(["chats", "requests", "settings"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() =>
                tab === "settings" ? void navigate({ to: "/settings" }) : setSidebarTab(tab)
              }
              className={cn(
                "relative rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                sidebarTab === tab
                  ? "liquid-btn gloss text-primary-foreground tab-active-shadow"
                  : "glass-soft text-foreground/80 hover:text-foreground",
              )}
            >
              {tab === "chats" ? t("chats") : tab === "requests" ? t("requests") : t("settings")}
              {tab === "requests" && friends.incoming.length > 0 && (
                <span
                  role="status"
                  aria-live="polite"
                  aria-label={`${friends.incoming.length} ${t("friendRequests")}`}
                  className="ms-1 rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground"
                >
                  {friends.incoming.length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="scrollbar-thin flex-1 overflow-y-auto">
          {sidebarTab === "requests" ? (
            <FriendsPanel
              meId={me.id}
              friends={friends}
              onOpenChat={(pid) => void openChatById(pid)}
              onOpenProfile={openPeerProfile}
              t={t}
            />
          ) : search.trim() ? (
            <SearchList
              results={searchResults}
              onPick={(p) => {
                // Non-friends get the friend-request flow instead of a chat.
                if (friends.statusWith(p.id) === "friends") void openChat(p);
                else setRequestTarget(p);
              }}
              onAvatar={openPeerProfile}
              storyOwners={storyOwners}
              seenStoryOwners={seenStoryOwners}
              closeStoryOwners={closeStoryOwners}
              t={t}
              isProfileOnline={isProfileOnline}
            />
          ) : (
            <>
              {groups.length > 0 && (
                <div className="px-2 pt-2">
                  <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("groups")}
                  </div>
                  <ul className="pb-2">
                    {groups.map((g) => (
                      <li key={g.id}>
                        <button
                          onClick={() =>
                            void navigate({
                              to: "/chat/$conversationId",
                              params: { conversationId: `g:${g.id}` },
                            })
                          }
                          className={cn(
                            "flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-start transition-colors hover:bg-accent",
                            activeGroupId === g.id && "bg-primary/10 ring-1 ring-primary/30",
                          )}
                        >
                          <div className="relative">
                            <PerryAvatar name={g.name} avatarUrl={g.avatar_url} />
                            <span className="absolute -bottom-0.5 -end-0.5 grid h-4 w-4 place-items-center rounded-full bg-primary text-primary-foreground">
                              <UsersRound className="h-2.5 w-2.5" />
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold">{g.name}</div>
                            <div className="truncate text-xs text-muted-foreground">
                              {g.description || t("groupInfo")}
                            </div>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <ChatList
                rows={chatRows}
                active={active}
                onPick={openChat}
                onAvatar={openPeerProfile}
                storyOwners={storyOwners}
                seenStoryOwners={seenStoryOwners}
                closeStoryOwners={closeStoryOwners}
                lang={lang}
                t={t}
                isProfileOnline={isProfileOnline}
              />
            </>
          )}
        </div>
      </aside>

      {/* Chat panel */}
      {activeGroupId ? (
        <GroupChat
          groupId={activeGroupId}
          me={me as any}
          authUserId={userId}
          lang={lang}
          t={t}
          onBack={() => void navigate({ to: "/chat" })}
          onOpenSettings={() => setGroupSettingsId(activeGroupId)}
        />
      ) : (
        <main
          className={cn(
            "flex h-full min-w-0 flex-1 flex-col",
            !(active || activeGroupId) && "hidden md:flex",
          )}
        >
          {active ? (
            <>
              {/* Header */}
              <div className="glass-bar mx-2 mt-2 flex items-center gap-2 rounded-2xl px-3 py-2.5 sm:gap-3 sm:px-4 shadow-[0_14px_34px_-20px_rgba(0,0,0,0.65)] md:mx-3 md:mt-3 md:rounded-3xl">
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden rounded-full icon-glass"
                  onClick={() => void navigate({ to: "/chat" })}
                  aria-label={t("back")}
                >
                  <PhArrowLeft className="h-4 w-4 rtl-flip" weight="bold" />
                </Button>
                <StoryRing
                  hasStory={storyOwners.has(active.id)}
                  seen={seenStoryOwners.has(active.id)}
                  size="sm"
                  onClick={() =>
                    storyOwners.has(active.id)
                      ? setStoryViewerPid(active.id)
                      : openPeerProfile(active.id)
                  }
                >
                  <PerryAvatar
                    name={active.full_name}
                    avatarUrl={active.avatar_url}
                    online={activeOnline}
                    size="sm"
                    frame={active.equipped_frame}
                  />
                </StoryRing>
                <div className="min-w-0 flex-1">
                  <div
                    className="inline-block max-w-full truncate rounded-md px-1.5 py-0.5 text-sm font-semibold"
                    style={
                      nameplateStyle(active.equipped_nameplate)
                        ? { background: nameplateStyle(active.equipped_nameplate)!, color: "#fff" }
                        : undefined
                    }
                  >
                    {active.full_name}
                  </div>
                  {(active.status || active.status_emoji) && (
                    <div className="truncate text-[11px] font-medium text-primary/90">
                      {renderEmojiText(
                        `${active.status_emoji ?? ""} ${active.status ?? ""}`.trim(),
                        EMOJI_SM,
                      )}
                    </div>
                  )}
                  <div className="truncate text-xs text-muted-foreground">
                    {typing.peerTyping ? (
                      <span className="font-medium text-primary animate-pulse">
                        {lang === "ar" ? "يكتب الآن…" : "typing…"}
                      </span>
                    ) : activeOnline ? (
                      t("online")
                    ) : canSeePresence(active) ? (
                      `${t("lastSeen")} ${formatLastSeen(active.last_seen, lang)}`
                    ) : (
                      t("hidden")
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full icon-glass"
                  onClick={() => setChatSearchOpen((v) => !v)}
                  aria-label={lang === "ar" ? "بحث في المحادثة" : "Search in chat"}
                >
                  <MagnifyingGlass className="h-4 w-4" weight="bold" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full icon-glass"
                  onClick={() => active && setPendingCall({ peer: active, kind: "audio" })}
                  aria-label={t("voiceCall")}
                >
                  <PhPhoneCall className="h-4 w-4" weight="bold" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full icon-glass"
                  onClick={() => active && setPendingCall({ peer: active, kind: "video" })}
                  aria-label={t("videoCall")}
                >
                  <VideoCamera className="h-4 w-4" weight="bold" />
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="rounded-full icon-glass"
                      aria-label={t("moreOptions")}
                    >
                      <DotsThreeVertical className="h-4 w-4" weight="bold" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-52">
                    <DropdownMenuItem onClick={() => openPeerProfile(active.id)}>
                      <User className="h-4 w-4" /> {t("viewProfile")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setWallpaperFor(active.id)}>
                      <Wallpaper className="h-4 w-4" /> {t("chatThemeForThisChat")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setPollBuilderOpen(true)}>
                      <BarChart3 className="h-4 w-4" /> {t("createPoll")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={cycleDisappear}>
                      <Timer className="h-4 w-4" /> {t("disappear")}:{" "}
                      {disappearLabel(disappearHours, lang === "ar")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setSchedOpen(true)}>
                      <Clock className="h-4 w-4" /> {t("scheduleMsg")}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => setConfirmDeleteConv(active)}>
                      <Eraser className="h-4 w-4" /> {t("deleteConversation")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => void toggleBlockPeer(active)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Ban className="h-4 w-4" />{" "}
                      {blockedPeers.has(active.id) ? t("unblockUser") : t("blockUser")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {chatSearchOpen && (
                <div className="glass-bar mx-2 mt-1.5 flex items-center gap-2 rounded-2xl px-4 py-2">
                  <MagnifyingGlass className="h-4 w-4 text-muted-foreground" weight="bold" />
                  <Input
                    autoFocus
                    value={chatQuery}
                    onChange={(e) => setChatQuery(e.target.value)}
                    placeholder={lang === "ar" ? "ابحث في هذه المحادثة…" : "Search this chat…"}
                    className="h-8 border-0 bg-muted"
                  />
                  {chatQuery.trim() && (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {activeMessages.length}
                    </span>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-full"
                    onClick={() => {
                      setChatSearchOpen(false);
                      setChatQuery("");
                    }}
                    aria-label={lang === "ar" ? "إغلاق" : "Close"}
                  >
                    <CloseIcon className="h-4 w-4" />
                  </Button>
                </div>
              )}
              {(blockedPeers.has(active.id) || blockedByPeers.has(active.id)) && (
                <div className="flex items-center justify-center gap-2 border-b border-border bg-destructive/10 px-4 py-2 text-xs text-destructive">
                  <Ban className="h-3.5 w-3.5" /> {t("cannotMessage")}
                </div>
              )}

              {/* Messages */}
              <div
                ref={scrollRef}
                className="scrollbar-thin flex-1 overflow-y-auto px-4 py-6"
                style={chatThemeStyle(chatThemeFor(active.id))}
              >
                {loadingChat ? (
                  <div className="flex justify-center pt-8">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  </div>
                ) : activeMessages.length === 0 ? (
                  <div className="mt-12 text-center text-sm text-muted-foreground">
                    {t("typeMessage")}
                  </div>
                ) : (
                  <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
                    {pinnedMsgs.length > 0 && !chatQuery.trim() && (
                      <div className="glass-strong sticky top-0 z-20 mb-1 space-y-1 rounded-2xl border-0 p-1.5">
                        {pinnedMsgs.map((pm) => (
                          <div
                            key={pm.id}
                            className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-accent"
                          >
                            <PinIcon className="h-3.5 w-3.5 shrink-0 text-primary" />
                            <button
                              className="min-w-0 flex-1 truncate text-start text-xs"
                              onClick={() =>
                                document
                                  .getElementById(`msg-${pm.id}`)
                                  ?.scrollIntoView({ behavior: "smooth", block: "center" })
                              }
                            >
                              {pm.message_type === "text" ? pm.content : `[${pm.message_type}]`}
                            </button>
                            <button
                              onClick={() => void togglePinMsg(pm.id)}
                              aria-label={lang === "ar" ? "إلغاء التثبيت" : "Unpin"}
                              className="grid h-5 w-5 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                            >
                              <CloseIcon className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {activeMessages.map((m, i) => {
                      const mine = m.sender_id === me.id;
                      const prev = activeMessages[i - 1];
                      const groupStart = !prev || prev.sender_id !== m.sender_id;
                      const showDayDivider =
                        !prev ||
                        getDayLabel(m.created_at, lang) !== getDayLabel(prev.created_at, lang);
                      return (
                        <div key={m.id} id={`msg-${m.id}`} className="flex flex-col gap-1.5">
                          {showDayDivider && (
                            <DateDivider label={getDayLabel(m.created_at, lang)} />
                          )}
                          <MessageBubble
                            msg={m}
                            mine={mine}
                            groupStart={groupStart}
                            lang={lang}
                            t={t}
                            meId={me.id}
                            peerName={active.full_name}
                            myName={me.full_name}
                            allMessages={messages}
                            reactions={reactionsByMessage.get(m.id) ?? []}
                            onReact={(emoji) => toggleReaction(m.id, emoji)}
                            onMediaClick={(id) => {
                              const i = mediaItems.findIndex((x) => x.id === id);
                              if (i >= 0) setLightbox(i);
                            }}
                            onOpenStory={(pid) => setStoryViewerPid(pid)}
                            onEdit={() => {
                              setEditingId(m.id);
                              composerRef.current?.setText(m.content);
                            }}
                            onReply={() => setReplyingTo(m)}
                            pinned={pinIds.includes(m.id)}
                            receiptsOn={me?.read_receipts_enabled !== false}
                            onTogglePin={() => void togglePinMsg(m.id)}
                            saved={savedIds.includes(m.id)}
                            onToggleSave={() => void toggleSaveMsg(m.id)}
                            onForward={() => setForwardMsg(m)}
                            pollVotes={pollVotes}
                            onVote={votePoll}
                            viewedOnce={viewedOnce}
                            onOpenViewOnce={openViewOnce}
                            myEmoji={myEmoji}
                            onDelete={(scope) => setConfirmDelete({ id: m.id, scope })}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Composer */}
              <div className="glass-bar mx-2 mb-2 rounded-2xl px-4 py-3 shadow-[0_-14px_34px_-20px_rgba(0,0,0,0.65)] md:mx-3 md:mb-3 md:rounded-3xl">
                {pendingUploads.length > 0 && (
                  <div className="mx-auto mb-2 flex max-w-3xl flex-col gap-2">
                    {pendingUploads.map((p) => (
                      <div
                        key={p.id}
                        className="relative ms-auto max-w-sm overflow-hidden rounded-2xl border border-border/60 bg-[var(--bubble-sent)] shadow-sm"
                      >
                        {p.preview ? (
                          <img
                            src={p.preview}
                            alt=""
                            className="block max-h-44 w-auto opacity-90"
                          />
                        ) : (
                          <div className="flex items-center gap-2 px-3 py-3 text-sm text-primary-foreground/90">
                            <FileText className="h-4 w-4 shrink-0" />
                            <span className="truncate">{p.name}</span>
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-black/50 px-2.5 py-1.5 backdrop-blur-[2px]">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
                            <div
                              className="h-full rounded-full bg-primary transition-[width] duration-200 ease-out"
                              style={{ width: `${p.pct}%` }}
                            />
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-white/90">
                            <span>{p.pct}%</span>
                            <button
                              type="button"
                              onClick={() => cancelPendingUpload(p.id)}
                              aria-label={lang === "ar" ? "إلغاء الرفع" : "Cancel upload"}
                              className="grid h-5 w-5 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {blockedPeers.has(active.id) ||
                blockedByPeers.has(active.id) ||
                friends.statusWith(active.id) !== "friends" ? (
                  <div className="mx-auto flex max-w-3xl items-center justify-center gap-2 rounded-full bg-muted px-4 py-3 text-sm text-muted-foreground">
                    <Ban className="h-4 w-4" />
                    {blockedPeers.has(active.id) || blockedByPeers.has(active.id)
                      ? t("cannotMessage")
                      : t("needFriendToMessage")}
                    {blockedPeers.has(active.id) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="ms-2 h-7 rounded-full"
                        onClick={() => void toggleBlockPeer(active)}
                      >
                        {t("unblockUser")}
                      </Button>
                    )}
                  </div>
                ) : (
                  <>
                    {editingId && (
                      <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2 rounded-lg bg-muted px-3 py-1.5 text-xs">
                        <Pencil className="h-3.5 w-3.5" />
                        <span className="flex-1">{t("edit")}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            composerRef.current?.clear();
                          }}
                          className="rounded p-1 hover:bg-accent"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                    {replyingTo && !editingId && (
                      <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2 rounded-lg border-s-4 border-primary bg-muted px-3 py-1.5 text-xs">
                        <Reply className="h-3.5 w-3.5 text-primary rtl-flip" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-primary">
                            {t("replyingTo")}{" "}
                            {replyingTo.sender_id === me.id ? t("you") : active.full_name}
                          </div>
                          <div className="truncate text-muted-foreground">
                            {replyingTo.message_type === "image"
                              ? "📷"
                              : replyingTo.message_type === "video"
                                ? "🎬"
                                : replyingTo.message_type === "voice"
                                  ? "🎙️"
                                  : replyingTo.message_type === "audio"
                                    ? "🎵"
                                    : replyingTo.message_type === "gif"
                                      ? "GIF"
                                      : replyingTo.message_type === "file"
                                        ? `📎 ${replyingTo.content || "file"}`
                                        : replyingTo.content.startsWith(STICKER_PREFIX)
                                          ? replyingTo.content.slice(STICKER_PREFIX.length)
                                          : replyingTo.content}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReplyingTo(null)}
                          className="rounded p-1 hover:bg-accent"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                    {recording ? (
                      <div className="mx-auto flex max-w-3xl items-center gap-3 rounded-full bg-muted px-4 py-2">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                        <span className="font-mono text-sm">
                          {String(Math.floor(recSeconds / 60)).padStart(2, "0")}:
                          {String(recSeconds % 60).padStart(2, "0")}
                        </span>
                        <span className="flex-1 text-sm text-muted-foreground">
                          {t("recordVoice")}…
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="rounded-full"
                          onClick={() => stopRecording(true)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          className="h-10 w-10 rounded-full bg-red-500 hover:bg-red-600 text-white"
                          onClick={() => stopRecording(false)}
                          aria-label={t("stopRecording")}
                        >
                          <Square className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <div className="mx-auto flex max-w-3xl items-center gap-2">
                        <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
                          <PopoverTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-11 w-11 shrink-0 rounded-full icon-glass"
                              aria-label={t("emoji")}
                            >
                              <Smiley className="h-5 w-5" weight="bold" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent side="top" align="start" className="w-auto border-0 p-0">
                            <EmojiPicker
                              theme={theme === "dark" ? EmojiTheme.DARK : EmojiTheme.LIGHT}
                              onEmojiClick={(e) => {
                                composerRef.current?.appendText(e.emoji);
                                setEmojiOpen(false);
                              }}
                              width={320}
                              height={380}
                              lazyLoadEmojis
                            />
                          </PopoverContent>
                        </Popover>
                        <Popover open={stickerOpen} onOpenChange={setStickerOpen}>
                          <PopoverTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-11 w-11 shrink-0 rounded-full icon-glass"
                              aria-label="GIF"
                            >
                              <PhSticker className="h-5 w-5" weight="bold" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent side="top" align="start" className="w-auto p-2">
                            <GifPicker
                              lang={lang}
                              onPick={(g) => {
                                setStickerOpen(false);
                                void sendMessage({
                                  type: "gif",
                                  content: g.title,
                                  mediaUrl: g.url,
                                });
                              }}
                            />
                          </PopoverContent>
                        </Popover>
                        <input
                          ref={viewOnceInputRef}
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleMediaPick(f, "view_once");
                            e.target.value = "";
                          }}
                        />
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleMediaPick(f, "image");
                            e.target.value = "";
                          }}
                        />
                        <input
                          ref={videoInputRef}
                          type="file"
                          accept="video/*"
                          hidden
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleMediaPick(f, "video");
                            e.target.value = "";
                          }}
                        />
                        <input
                          ref={audioInputRef}
                          type="file"
                          accept="audio/*"
                          hidden
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleMediaPick(f, "audio");
                            e.target.value = "";
                          }}
                        />
                        <input
                          ref={docInputRef}
                          type="file"
                          hidden
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleMediaPick(f, "file");
                            e.target.value = "";
                          }}
                        />
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-11 w-11 shrink-0 rounded-full icon-glass"
                              aria-label={t("attach")}
                            >
                              <PhPlus className="h-5 w-5" weight="bold" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" side="top" className="min-w-44">
                            <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
                              <ImageIcon className="me-2 h-4 w-4" />
                              {t("attachImage")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => viewOnceInputRef.current?.click()}>
                              <Eye className="me-2 h-4 w-4" />
                              {t("attachViewOnce")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => videoInputRef.current?.click()}>
                              <Film className="me-2 h-4 w-4" />
                              {t("attachVideo")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => audioInputRef.current?.click()}>
                              <Music className="me-2 h-4 w-4" />
                              {t("attachAudio")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => docInputRef.current?.click()}>
                              <FileText className="me-2 h-4 w-4" />
                              {t("attachFile")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                        <Composer
                          ref={composerRef}
                          placeholder={editingId ? t("edit") : t("typeMessage")}
                          sendLabel={t("send")}
                          micLabel={t("recordVoice")}
                          translateLabel={
                            lang === "ar"
                              ? active.preferred_language === "ar"
                                ? "ترجمة للعربية"
                                : "ترجمة للإنجليزية"
                              : active.preferred_language === "ar"
                                ? "Translate to Arabic"
                                : "Translate to English"
                          }
                          editing={!!editingId}
                          onSend={handleComposerSend}
                          onStartRecord={startRecording}
                          onTyping={typing.notify}
                          onTranslate={handleTranslateDraft}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          ) : (
            <EmptyChat t={t} />
          )}
        </main>
      )}
      <CallManager
        me={me}
        pendingCall={pendingCall}
        onCallHandled={() => setPendingCall(null)}
        t={t}
      />
      <CallLogSheet
        open={callLogOpen}
        onOpenChange={setCallLogOpen}
        me={me}
        lang={lang}
        t={t}
        onCall={(peer, kind) => setPendingCall({ peer: peer as Profile, kind })}
      />
      <MediaLightbox
        items={mediaItems}
        index={lightbox}
        onIndex={setLightbox}
        onClose={() => setLightbox(null)}
      />
      <Dialog open={!!wallpaperFor} onOpenChange={(o) => !o && setWallpaperFor(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("chatThemeForThisChat")}</DialogTitle>
          </DialogHeader>
          {wallpaperFor && (
            <ChatThemePicker
              allowDefault
              value={chatThemeFor(wallpaperFor)}
              onChange={(c) => setChatThemeFor(wallpaperFor, c)}
            />
          )}
        </DialogContent>
      </Dialog>

      <ProfileDialog
        open={profileOpen}
        onOpenChange={setProfileOpen}
        me={me}
        userId={userId}
        onUpdated={(p) => setMe(p)}
        t={t}
      />
      <StoryComposer
        open={addStoryOpen}
        onOpenChange={setAddStoryOpen}
        meProfileId={me.id}
        authUserId={userId}
        friends={friends}
        t={t}
      />
      <StoryViewer
        open={!!storyViewerPid}
        profileId={storyViewerPid}
        order={storyOrder}
        me={me as any}
        peers={peers as any}
        onClose={() => setStoryViewerPid(null)}
        onNavigate={(pid) => setStoryViewerPid(pid)}
        onReply={(peerId, txt, snap) => sendDirectMessage(peerId, txt, snap)}
        t={t}
        lang={lang}
      />
      <UserProfileSheet
        open={!!peerProfileId}
        onOpenChange={(o) => !o && setPeerProfileId(null)}
        closeStory={peerProfileId ? closeStoryOwners.has(peerProfileId) : false}
        profileId={peerProfileId}
        meProfileId={me.id}
        friends={friends}
        onOpenStories={(pid) => {
          setPeerProfileId(null);
          setStoryViewerPid(pid);
        }}
        onMessage={async () => {
          if (!peerProfileId) return;
          const pid = peerProfileId;
          setPeerProfileId(null);
          await openChatById(pid);
        }}
        onCall={(kind) => {
          if (!peerProfileId) return;
          const peer = peers[peerProfileId];
          if (peer) setPendingCall({ peer, kind });
          setPeerProfileId(null);
        }}
        onDeleteConversation={() => {
          if (!peerProfileId) return;
          const peer = peers[peerProfileId];
          if (peer) setConfirmDeleteConv(peer);
          setPeerProfileId(null);
        }}
        onBlockChange={(blocked) => {
          if (!peerProfileId) return;
          setBlockedPeers((s) => {
            const n = new Set(s);
            if (blocked) n.add(peerProfileId);
            else n.delete(peerProfileId);
            return n;
          });
        }}
        t={t}
        lang={lang}
      />
      <FriendRequestDialog
        open={!!requestTarget}
        profile={requestTarget as any}
        onOpenChange={(o) => !o && setRequestTarget(null)}
        onSend={async (msg) => {
          if (!requestTarget) return;
          await friends.sendRequest(requestTarget.id, msg);
        }}
        t={t}
      />
      <AlertDialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmDelete?.scope === "all" ? t("deleteForEveryone") : t("deleteForMe")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDelete?.scope === "all" ? t("deleted") : t("deleteForMe")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!confirmDelete) return;
                if (confirmDelete.scope === "all") void deleteForEveryone(confirmDelete.id);
                else deleteForMe(confirmDelete.id);
                setConfirmDelete(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t("save")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={!!confirmDeleteConv}
        onOpenChange={(o) => !o && setConfirmDeleteConv(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteConversation")}</AlertDialogTitle>
            <AlertDialogDescription>{t("confirmDeleteConversation")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirmDeleteConv) void deleteConversationWith(confirmDeleteConv);
                setConfirmDeleteConv(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t("deleteConversation")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <GroupCreateDialog
        open={groupCreateOpen}
        onOpenChange={setGroupCreateOpen}
        meProfileId={me.id}
        onCreated={(gid) =>
          void navigate({ to: "/chat/$conversationId", params: { conversationId: `g:${gid}` } })
        }
        t={t}
      />
      <GroupSettingsSheet
        open={!!groupSettingsId}
        onOpenChange={(o) => !o && setGroupSettingsId(null)}
        groupId={groupSettingsId}
        meProfileId={me.id}
        authUserId={userId}
        friends={friends}
        onGroupDeleted={() => {
          setGroupSettingsId(null);
          setActiveGroupId(null);
        }}
        onLeft={() => {
          setGroupSettingsId(null);
          setActiveGroupId(null);
        }}
        t={t}
      />
    </div>
  );
}

function MessageBubble({
  msg,
  mine,
  groupStart,
  lang,
  t,
  meId,
  peerName,
  myName,
  allMessages,
  reactions,
  onReact,
  onEdit,
  onDelete,
  onReply,
  pinned,
  receiptsOn,
  onTogglePin,
  saved,
  onToggleSave,
  onForward,
  pollVotes,
  onVote,
  viewedOnce,
  onOpenViewOnce,
  myEmoji,
  onMediaClick,
  onOpenStory,
}: {
  msg: Message;
  mine: boolean;
  groupStart: boolean;
  lang: "en" | "ar";
  t: (k: any) => string;
  meId: string;
  reactions: Reaction[];
  peerName: string;
  myName: string;
  allMessages: Message[];
  onReact: (emoji: string) => void;
  onEdit: () => void;
  onReply: () => void;
  pinned?: boolean;
  receiptsOn?: boolean;
  onTogglePin?: () => void;
  saved?: boolean;
  onToggleSave?: () => void;
  onForward?: () => void;
  pollVotes?: PollVote[];
  onVote?: (messageId: string, optionIndex: number) => void;
  viewedOnce?: Set<string>;
  onOpenViewOnce?: (messageId: string) => void;
  myEmoji?: string[];
  onMediaClick: (messageId: string) => void;
  /** Open the story/status a reply refers to (owner's story stack). */
  onOpenStory?: (profileId: string) => void;
  onDelete: (scope: "me" | "all") => void;
}) {
  const isSticker = msg.message_type === "sticker" || msg.content.startsWith(STICKER_PREFIX);
  const stickerEmoji = isSticker ? msg.content.replace(STICKER_PREFIX, "") : "";
  const canEdit =
    mine &&
    msg.message_type === "text" &&
    Date.now() - new Date(msg.created_at).getTime() < EDIT_WINDOW_MS &&
    !msg.deleted_for_everyone;
  const repliedMsg = msg.reply_to_id ? allMessages.find((x) => x.id === msg.reply_to_id) : null;
  const repliedAuthor = repliedMsg ? (repliedMsg.sender_id === meId ? myName : peerName) : "";
  const repliedPreview = repliedMsg
    ? repliedMsg.message_type === "image"
      ? "📷"
      : repliedMsg.message_type === "video"
        ? "🎬"
        : repliedMsg.message_type === "voice"
          ? "🎙️"
          : repliedMsg.message_type === "audio"
            ? "🎵"
            : repliedMsg.message_type === "gif"
              ? "GIF"
              : repliedMsg.message_type === "file"
                ? `📎 ${repliedMsg.content || "file"}`
                : repliedMsg.content.startsWith(STICKER_PREFIX)
                  ? repliedMsg.content.slice(STICKER_PREFIX.length)
                  : repliedMsg.content
    : "";
  const reactionGroups = useMemo(() => {
    const groups = new Map<string, { count: number; mine: boolean }>();
    for (const r of reactions) {
      const g = groups.get(r.emoji) ?? { count: 0, mine: false };
      g.count++;
      if (r.profile_id === meId) g.mine = true;
      groups.set(r.emoji, g);
    }
    return Array.from(groups.entries());
  }, [reactions, meId]);

  const seenTooltip =
    receiptsOn && msg.read_at
      ? `${t("seenAt")} ${new Date(msg.read_at).toLocaleString(lang === "ar" ? "ar" : "en")}`
      : `${t("deliveredAt")} ${new Date(msg.created_at).toLocaleString(lang === "ar" ? "ar" : "en")}`;

  if (msg.deleted_for_everyone) {
    return (
      <div
        className={cn(
          "animate-msg-in flex",
          mine ? "justify-end" : "justify-start",
          groupStart ? "mt-2" : "mt-0.5",
        )}
      >
        <div className="max-w-[78%] rounded-2xl border border-dashed border-border bg-muted/40 px-3.5 py-2 text-sm italic text-muted-foreground">
          {t("deleted")}
        </div>
      </div>
    );
  }

  if (msg.message_type === "poll") {
    return (
      <PollBubble
        msg={msg}
        mine={mine}
        groupStart={groupStart}
        meId={meId}
        votes={pollVotes?.filter((v) => v.message_id === msg.id) ?? []}
        onVote={(mid, idx) => onVote?.(mid, idx)}
        t={t}
        lang={lang}
      />
    );
  }

  if (msg.message_type === "view_once") {
    return (
      <ViewOnceBubble
        msg={msg}
        mine={mine}
        groupStart={groupStart}
        viewed={viewedOnce?.has(msg.id) ?? false}
        onOpen={(id) => onOpenViewOnce?.(id)}
        t={t}
        lang={lang}
      />
    );
  }

  return (
    <div
      className={cn(
        "group animate-msg-in flex items-end gap-1",
        mine ? "justify-end" : "justify-start",
        groupStart ? "mt-2" : "mt-0.5",
      )}
    >
      <div
        className="relative flex max-w-[78%] flex-col cursor-pointer"
        onClick={(e) => {
          const tgt = e.target as HTMLElement;
          // Don't trigger reply when interacting with controls or links
          if (tgt.closest("a,button,video,audio,input,textarea,[role='button']")) return;
          onReply();
        }}
        title={t("tapToReply")}
      >
        <div className={cn("pointer-events-none absolute top-1 z-10", mine ? "end-1" : "end-1")}>
          <MessageMenu
            mine={mine}
            canEdit={canEdit}
            canCopy={msg.message_type === "text" && !!msg.content}
            onCopy={() => {
              try {
                void navigator.clipboard.writeText(msg.content);
                toast.success("✓");
              } catch {
                /* swallow */
              }
            }}
            onReact={onReact}
            onReply={onReply}
            onEdit={onEdit}
            onDelete={onDelete}
            t={t}
            lang={lang}
            pinned={pinned}
            onTogglePin={msg.deleted_for_everyone ? undefined : onTogglePin}
            saved={saved}
            onToggleSave={msg.deleted_for_everyone ? undefined : onToggleSave}
            onForward={msg.deleted_for_everyone ? undefined : onForward}
            myEmoji={myEmoji}
          />
        </div>
        {msg.reply_story && (
          <button
            type="button"
            onClick={() => onOpenStory?.(msg.reply_story!.owner_id)}
            title={t("replyToStory")}
            className={cn(
              "mb-0.5 flex max-w-full items-center gap-2 overflow-hidden rounded-lg border-s-2 px-2 py-1 text-start text-xs transition-opacity hover:opacity-80",
              mine
                ? "border-primary-foreground/60 bg-[color-mix(in_oklab,var(--bubble-sent)_70%,black_10%)] text-primary-foreground/90"
                : "border-primary bg-muted text-foreground",
            )}
          >
            {msg.reply_story.kind === "media" && msg.reply_story.media_url ? (
              <SecureImg
                url={msg.reply_story.media_url}
                cached
                alt=""
                className="h-8 w-8 shrink-0 rounded-md object-cover"
              />
            ) : (
              <span
                className="grid h-8 min-w-8 shrink-0 place-items-center rounded-md px-1 text-sm font-bold text-white"
                style={{ background: msg.reply_story.bg_color ?? "var(--primary)" }}
              >
                {(msg.reply_story.text ?? "📌").slice(0, 2)}
              </span>
            )}
            <span className="truncate font-semibold opacity-80">{t("replyToStory")}</span>
          </button>
        )}
        {repliedMsg && (
          <div
            className={cn(
              "mb-0.5 max-w-full overflow-hidden rounded-lg border-s-2 px-2.5 py-1 text-xs",
              mine
                ? "border-primary-foreground/60 bg-[color-mix(in_oklab,var(--bubble-sent)_70%,black_10%)] text-primary-foreground/90"
                : "border-primary bg-muted text-foreground",
            )}
          >
            <div className="truncate font-semibold opacity-80">{repliedAuthor}</div>
            <div className="truncate opacity-90">{repliedPreview}</div>
          </div>
        )}
        {isSticker ? (
          <div className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
            <div className="select-none text-6xl leading-none drop-shadow-sm">{stickerEmoji}</div>
            <MetaRow
              mine={mine}
              msg={msg}
              lang={lang}
              t={t}
              seenTooltip={seenTooltip}
              receiptsOn={receiptsOn}
            />
          </div>
        ) : msg.message_type === "image" && msg.media_url ? (
          <div
            onClick={() => onMediaClick(msg.id)}
            className={cn(
              "cursor-zoom-in overflow-hidden rounded-2xl shadow-sm",
              mine ? "bubble-sent-grad" : "bg-[var(--bubble-received)]",
            )}
          >
            <SecureImg
              url={msg.media_url}
              cached
              alt=""
              className="block max-h-80 w-full object-cover"
              loading="lazy"
            />
            <div
              className={cn(
                "px-2 py-1",
                mine ? "text-primary-foreground/80" : "text-muted-foreground",
              )}
            >
              <MetaRow
                mine={mine}
                msg={msg}
                lang={lang}
                t={t}
                seenTooltip={seenTooltip}
                receiptsOn={receiptsOn}
              />
            </div>
          </div>
        ) : msg.message_type === "gif" && msg.media_url ? (
          <div
            onClick={() => onMediaClick(msg.id)}
            className={cn("cursor-zoom-in flex flex-col", mine ? "items-end" : "items-start")}
          >
            <div className="overflow-hidden rounded-2xl bg-muted shadow-sm">
              <SecureImg
                url={msg.media_url}
                cached
                alt={msg.content || "Animated GIF in chat"}
                loading="lazy"
                className="block h-auto w-[220px] max-w-full object-cover"
              />
            </div>
            <MetaRow
              mine={mine}
              msg={msg}
              lang={lang}
              t={t}
              seenTooltip={seenTooltip}
              receiptsOn={receiptsOn}
            />
          </div>
        ) : msg.message_type === "video" && msg.media_url ? (
          <div
            onClick={() => onMediaClick(msg.id)}
            className={cn(
              "cursor-pointer overflow-hidden rounded-2xl shadow-sm",
              mine ? "bubble-sent-grad" : "bg-[var(--bubble-received)]",
            )}
          >
            <SecureVideo
              url={msg.media_url}
              cached
              controls
              className="block max-h-80 w-full"
              preload="metadata"
            />
            <div
              className={cn(
                "px-2 py-1",
                mine ? "text-primary-foreground/80" : "text-muted-foreground",
              )}
            >
              <MetaRow
                mine={mine}
                msg={msg}
                lang={lang}
                t={t}
                seenTooltip={seenTooltip}
                receiptsOn={receiptsOn}
              />
            </div>
          </div>
        ) : (msg.message_type === "voice" || msg.message_type === "audio") && msg.media_url ? (
          <div
            className={cn(
              "rounded-2xl px-3 py-2 shadow-sm",
              mine
                ? "bubble-sent-grad bubble-tail-right text-[var(--bubble-sent-foreground)]"
                : "bg-[var(--bubble-received)] bubble-tail-left text-[var(--bubble-received-foreground)]",
            )}
          >
            <VoicePlayer src={msg.media_url} mine={mine} />
            <MetaRow
              mine={mine}
              msg={msg}
              lang={lang}
              t={t}
              seenTooltip={seenTooltip}
              receiptsOn={receiptsOn}
            />
          </div>
        ) : msg.message_type === "file" && msg.media_url ? (
          <div
            className={cn(
              "rounded-2xl px-3 py-2 shadow-sm",
              mine
                ? "bubble-sent-grad bubble-tail-right text-[var(--bubble-sent-foreground)]"
                : "bg-[var(--bubble-received)] bubble-tail-left text-[var(--bubble-received-foreground)]",
            )}
          >
            <SecureFileLink
              url={msg.media_url}
              className="flex items-center gap-2 rounded-lg bg-black/10 px-2 py-1.5 hover:bg-black/20"
            >
              <FileText className="h-5 w-5 shrink-0" />
              <span className="truncate text-sm font-medium">{msg.content || "file"}</span>
              <Download className="ms-auto h-4 w-4 opacity-80" />
            </SecureFileLink>
            <MetaRow
              mine={mine}
              msg={msg}
              lang={lang}
              t={t}
              seenTooltip={seenTooltip}
              receiptsOn={receiptsOn}
            />
          </div>
        ) : (
          <div
            className={cn(
              "rounded-2xl px-3.5 py-2 text-sm leading-snug shadow-sm",
              mine
                ? "bubble-sent-grad text-[var(--bubble-sent-foreground)] bubble-tail-right"
                : "bg-[var(--bubble-received)] text-[var(--bubble-received-foreground)] bubble-tail-left",
            )}
          >
            {isEmojiOnly(msg.content) ? (
              // Telegram-style: a message that is nothing but emoji renders large.
              <div className="select-none leading-none">
                {renderEmojiText(
                  msg.content.trim(),
                  [...msg.content.trim()].length <= 6 ? "h-14 w-14" : "h-8 w-8",
                )}
              </div>
            ) : (
              <div className="whitespace-pre-wrap break-words">
                {renderEmojiText(
                  msg.content,
                  "mx-0.5 inline-block h-[1.35em] w-[1.35em] align-[-0.3em]",
                )}
              </div>
            )}
            <MetaRow
              mine={mine}
              msg={msg}
              lang={lang}
              t={t}
              seenTooltip={seenTooltip}
              receiptsOn={receiptsOn}
            />
          </div>
        )}
        {reactionGroups.length > 0 && (
          <div className={cn("mt-1 flex flex-wrap gap-1", mine ? "justify-end" : "justify-start")}>
            {reactionGroups.map(([emoji, g]) => (
              <button
                key={emoji}
                onClick={() => onReact(emoji)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors",
                  g.mine
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-card text-foreground hover:bg-accent",
                )}
              >
                {emoji.startsWith("http") ? (
                  <img src={emoji} alt="" className="h-4 w-4 rounded-full object-cover" />
                ) : (
                  <EmojiGlyph emoji={emoji} className="h-4 w-4" />
                )}
                {g.count > 1 && <span className="font-medium">{g.count}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MetaRow({
  mine,
  msg,
  lang,
  t,
  seenTooltip,
  receiptsOn = true,
}: {
  mine: boolean;
  msg: Message;
  lang: "en" | "ar";
  t: (k: any) => string;
  seenTooltip: string;
  receiptsOn?: boolean;
}) {
  return (
    <div
      className={cn(
        "mt-0.5 flex items-center gap-1 text-end text-[10px] opacity-80",
        mine ? "justify-end text-primary-foreground/80" : "justify-end text-muted-foreground",
      )}
    >
      {msg.edited_at && <span className="italic">{t("edited")}</span>}
      <span>{formatTime(msg.created_at, lang)}</span>
      {mine && (
        <span title={seenTooltip} className="inline-flex">
          {msg.id.startsWith("tmp-") ? (
            // Optimistic row still in flight — spinner until the real row replaces it.
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : !receiptsOn ? (
            // Receipts disabled: a single sent check instead of hiding the marks.
            <Check className="h-3.5 w-3.5" />
          ) : msg.read_at ? (
            <CheckCheck className="h-3.5 w-3.5" style={{ color: "oklch(0.78 0.16 220)" }} />
          ) : msg.is_read ? (
            <CheckCheck className="h-3.5 w-3.5" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
        </span>
      )}
    </div>
  );
}

function MessageMenu({
  mine,
  canEdit,
  canCopy,
  onCopy,
  onReact,
  onReply,
  onEdit,
  onDelete,
  t,
  pinned,
  onTogglePin,
  saved,
  onToggleSave,
  onForward,
  myEmoji,
  lang,
}: {
  mine: boolean;
  canEdit: boolean;
  canCopy: boolean;
  onCopy: () => void;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onEdit: () => void;
  pinned?: boolean;
  onTogglePin?: () => void;
  saved?: boolean;
  onToggleSave?: () => void;
  onForward?: () => void;
  myEmoji?: string[];
  lang?: "en" | "ar";
  onDelete: (scope: "me" | "all") => void;
  t: (k: any) => string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("react")}
          className={cn(
            "pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card/90 text-foreground/70 shadow-sm backdrop-blur transition-opacity hover:text-foreground",
            open ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus:opacity-100",
          )}
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={mine ? "end" : "start"} className="w-52 p-1">
        <div className="flex items-center justify-between gap-0.5 px-1 pb-1">
          {QUICK_REACTIONS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => {
                onReact(e);
                setOpen(false);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full text-base transition-transform hover:scale-125 hover:bg-accent"
            >
              <EmojiGlyph emoji={e} className="h-5 w-5" />
            </button>
          ))}
        </div>
        {myEmoji && myEmoji.length > 0 && (
          <div className="flex flex-wrap gap-1 px-1 pb-1">
            {myEmoji.map((url) => (
              <button
                key={url}
                type="button"
                onClick={() => {
                  onReact(url);
                  setOpen(false);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full transition-transform hover:scale-125 hover:bg-accent"
              >
                <img src={url} alt="" className="h-6 w-6 rounded-full object-cover" />
              </button>
            ))}
          </div>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onReply}>
          <CornerUpLeft className="h-4 w-4 rtl-flip" /> {t("reply")}
        </DropdownMenuItem>
        {onTogglePin && (
          <DropdownMenuItem onClick={onTogglePin}>
            <PinIcon className="h-4 w-4" />{" "}
            {lang === "ar"
              ? pinned
                ? "إلغاء التثبيت"
                : "تثبيت الرسالة"
              : pinned
                ? "Unpin"
                : "Pin message"}
          </DropdownMenuItem>
        )}
        {onToggleSave && (
          <DropdownMenuItem onClick={onToggleSave}>
            <Bookmark className={cn("h-4 w-4", saved && "fill-current")} />{" "}
            {saved ? t("unsaveMessage") : t("saveMessage")}
          </DropdownMenuItem>
        )}
        {onForward && (
          <DropdownMenuItem onClick={onForward}>
            <Share2 className="h-4 w-4 rtl-flip" /> {t("forward")}
          </DropdownMenuItem>
        )}
        {canCopy && (
          <DropdownMenuItem onClick={onCopy}>
            <Copy className="h-4 w-4" /> {t("copyText")}
          </DropdownMenuItem>
        )}
        {canEdit && (
          <DropdownMenuItem onClick={onEdit}>
            <Pencil className="h-4 w-4" /> {t("edit")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => onDelete("me")}>
          <Trash2 className="h-4 w-4" /> {t("deleteForMe")}
        </DropdownMenuItem>
        {mine && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onDelete("all")}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="h-4 w-4" /> {t("deleteForEveryone")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function useStoredSet(key: string) {
  const [set, setSet] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      setSet(new Set(JSON.parse(localStorage.getItem(key) || "[]")));
    } catch {
      /* ignore */
    }
  }, [key]);
  const toggle = (id: string) =>
    setSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(key, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
  return [set, toggle] as const;
}

function ChatList({
  rows: allRows,
  active,
  onPick,
  onAvatar,
  storyOwners,
  seenStoryOwners,
  closeStoryOwners,
  lang,
  t,
  isProfileOnline,
}: {
  rows: ChatRow[];
  active: Profile | null;
  onPick: (p: Profile) => void;
  onAvatar: (pid: string) => void;
  storyOwners: Set<string>;
  seenStoryOwners: Set<string>;
  closeStoryOwners?: Set<string>;
  lang: "en" | "ar";
  t: (k: any) => string;
  isProfileOnline: (p: Profile) => boolean;
}) {
  const [pinned, togglePin] = useStoredSet("perry:pinnedChats");
  const [favs, toggleFav] = useStoredSet("perry:favoriteChats");
  const [filter, setFilter] = useState<"all" | "unread" | "favs">("all");
  const ar = lang === "ar";
  const rows = allRows
    .filter((r) => filter === "all" || (filter === "unread" ? r.unread > 0 : favs.has(r.peer.id)))
    .sort((a, b) => Number(pinned.has(b.peer.id)) - Number(pinned.has(a.peer.id)));
  const chips = (
    <div className="flex gap-1.5 px-3 pb-2 pt-1">
      {(
        [
          ["all", ar ? "الكل" : "All"],
          ["unread", ar ? "غير مقروءة" : "Unread"],
          ["favs", ar ? "المفضلة" : "Favorites"],
        ] as const
      ).map(([k, label]) => (
        <button
          key={k}
          onClick={() => setFilter(k)}
          aria-pressed={filter === k}
          className={cn(
            "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
            filter === k
              ? "glass-soft text-primary ring-1 ring-primary/45"
              : "glass-soft text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
  if (rows.length === 0) {
    return (
      <>
        {allRows.length > 0 && chips}
        <div className="px-6 py-16 text-center">
          <MessageCircle className="mx-auto h-10 w-10 text-muted-foreground/40" />
          <div className="mt-4 text-sm font-medium">
            {allRows.length > 0 ? (ar ? "لا توجد محادثات هنا" : "Nothing here") : t("noChats")}
          </div>
          {allRows.length === 0 && (
            <div className="mt-1 text-xs text-muted-foreground">{t("noChatsHint")}</div>
          )}
        </div>
      </>
    );
  }
  return (
    <>
      {chips}
      <ul className="px-2 pb-4">
        {rows.map(({ peer, last, unread }) => {
          const isPinned = pinned.has(peer.id);
          const isFav = favs.has(peer.id);
          const preview =
            last.message_type === "image"
              ? "📷"
              : last.message_type === "voice"
                ? "🎙️"
                : last.message_type === "video"
                  ? "🎬"
                  : last.message_type === "audio"
                    ? "🎵"
                    : last.message_type === "gif"
                      ? "GIF"
                      : last.message_type === "file"
                        ? `📎 ${last.content || "file"}`
                        : last.content.startsWith(STICKER_PREFIX)
                          ? last.content.slice(STICKER_PREFIX.length)
                          : last.deleted_for_everyone
                            ? t("deleted")
                            : last.content;
          return (
            <li key={peer.id}>
              <div
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-start transition-colors hover:bg-accent",
                  active?.id === peer.id &&
                    "bg-primary/10 ring-1 ring-primary/30 shadow-[0_2px_12px_color-mix(in_oklab,var(--primary)_18%,transparent)]",
                )}
              >
                <StoryRing
                  hasStory={storyOwners.has(peer.id)}
                  seen={seenStoryOwners.has(peer.id)}
                  close={closeStoryOwners?.has(peer.id)}
                  onClick={() => (storyOwners.has(peer.id) ? onAvatar(peer.id) : onAvatar(peer.id))}
                >
                  <PerryAvatar
                    name={peer.full_name}
                    avatarUrl={peer.avatar_url}
                    online={isProfileOnline(peer)}
                    frame={peer.equipped_frame}
                  />
                </StoryRing>
                <button onClick={() => onPick(peer)} className="min-w-0 flex-1 text-start">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1 truncate text-sm font-semibold">
                      <span className="truncate">{peer.full_name}</span>
                      {isPinned && <PinIcon className="h-3 w-3 shrink-0 text-primary" />}
                      {isFav && <StarIcon className="h-3 w-3 shrink-0 fill-primary text-primary" />}
                    </div>
                    <div className="shrink-0 text-[11px] text-muted-foreground">
                      {formatTime(last.created_at, lang)}
                    </div>
                  </div>
                  {(peer.status || peer.status_emoji) && (
                    <div className="truncate text-[11px] font-medium text-primary/90">
                      {renderEmojiText(
                        `${peer.status_emoji ?? ""} ${peer.status ?? ""}`.trim(),
                        EMOJI_SM,
                      )}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <div className="truncate text-xs text-muted-foreground">
                      {renderEmojiText(preview || "", EMOJI_SM)}
                    </div>
                    {unread > 0 && (
                      <span className="ms-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                        {unread}
                      </span>
                    )}
                  </div>
                </button>
                <div className="flex shrink-0 flex-col gap-0.5">
                  <button
                    onClick={() => togglePin(peer.id)}
                    aria-label={
                      ar ? (isPinned ? "إلغاء التثبيت" : "تثبيت") : isPinned ? "Unpin" : "Pin"
                    }
                    className={cn(
                      "grid h-6 w-6 place-items-center rounded-full hover:bg-muted",
                      isPinned ? "text-primary" : "text-muted-foreground/60",
                    )}
                  >
                    <PinIcon className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => toggleFav(peer.id)}
                    aria-label={ar ? "المفضلة" : "Favorite"}
                    className={cn(
                      "grid h-6 w-6 place-items-center rounded-full hover:bg-muted",
                      isFav ? "text-primary" : "text-muted-foreground/60",
                    )}
                  >
                    <StarIcon className={cn("h-3.5 w-3.5", isFav && "fill-primary")} />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function SearchList({
  results,
  onPick,
  onAvatar,
  storyOwners,
  seenStoryOwners,
  closeStoryOwners,
  t,
  isProfileOnline,
}: {
  results: Profile[];
  onPick: (p: Profile) => void;
  t: (k: any) => string;
  isProfileOnline: (p: Profile) => boolean;
  onAvatar: (pid: string) => void;
  storyOwners: Set<string>;
  seenStoryOwners: Set<string>;
  closeStoryOwners?: Set<string>;
}) {
  if (results.length === 0) {
    return <div className="py-12 text-center text-sm text-muted-foreground">{t("noResults")}</div>;
  }
  return (
    <ul className="px-2 pb-4">
      {results.map((p) => (
        <li key={p.id}>
          <div className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-start transition-colors hover:bg-accent">
            <StoryRing
              hasStory={storyOwners.has(p.id)}
              seen={seenStoryOwners.has(p.id)}
              close={closeStoryOwners?.has(p.id)}
              size="sm"
              onClick={() => onAvatar(p.id)}
            >
              <PerryAvatar
                name={p.full_name}
                avatarUrl={p.avatar_url}
                online={isProfileOnline(p)}
                size="sm"
                frame={p.equipped_frame}
              />
            </StoryRing>
            <button onClick={() => onPick(p)} className="min-w-0 flex-1 text-start">
              <div className="truncate text-sm font-semibold">{p.full_name}</div>
              <div className="truncate text-xs text-muted-foreground">@{p.username}</div>
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function EmptyChat({ t }: { t: (k: any) => string }) {
  return (
    <div className="chat-ambience flex flex-1 items-center justify-center bg-background">
      <div className="text-center">
        <div
          className="float-slow mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl text-primary-foreground shadow-[var(--shadow-soft)]"
          style={{ backgroundImage: "var(--gradient-primary)" }}
        >
          <MessageCircle className="h-10 w-10" />
        </div>
        <h2 className="text-lg font-semibold">{t("selectChat")}</h2>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">{t("selectChatHint")}</p>
      </div>
    </div>
  );
}

function ProfileDialog({
  open,
  onOpenChange,
  me,
  userId,
  onUpdated,
  t,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  me: Profile;
  userId: string;
  onUpdated: (p: Profile) => void;
  t: (k: any) => string;
}) {
  const [name, setName] = useState(me.full_name);
  const [bio, setBio] = useState<string>((me as any).bio || "");
  const [spotify, setSpotify] = useState<string>((me as any).spotify_track_url || "");
  const { lang } = usePerry();
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) {
      setName(me.full_name);
      setBio((me as any).bio || "");
      setSpotify((me as any).spotify_track_url || "");
    }
  }, [open, me]);

  async function pickAvatar(file: File) {
    setSaving(true);
    try {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const { url } = await uploadToBucket(userId, file, ext, "avatar", "image");
      const { data, error } = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("id", me.id)
        .select()
        .single();
      if (error) throw error;
      onUpdated(data as Profile);
      toast.success("✓");
    } catch (e: any) {
      toast.error(e?.message || "Upload failed");
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    setSaving(true);
    const parsedName = fullNameSchema.safeParse(sanitizeText(name, 60));
    const parsedBio = bioSchema.safeParse(sanitizeText(bio, 300));
    if (!parsedName.success || !parsedBio.success) {
      setSaving(false);
      toast.error(lang === "ar" ? "تحقق من الاسم والنبذة" : "Check your name and bio");
      return;
    }
    const updates: any = {
      full_name: parsedName.data,
      bio: parsedBio.data || null,
    };
    const trimmedSpotify = spotify.trim();
    if (trimmedSpotify !== ((me as any).spotify_track_url || "")) {
      if (!trimmedSpotify) {
        updates.spotify_track_url = null;
        updates.spotify_track_title = null;
        updates.spotify_track_artist = null;
        updates.spotify_track_image = null;
      } else {
        const meta = isSpotifyUrl(trimmedSpotify) ? await fetchSpotifyMeta(trimmedSpotify) : null;
        if (!meta) {
          toast.error("Invalid Spotify track URL");
          setSaving(false);
          return;
        }
        updates.spotify_track_url = trimmedSpotify;
        updates.spotify_track_title = meta.title;
        updates.spotify_track_artist = meta.artist;
        updates.spotify_track_image = meta.image;
      }
    }
    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", me.id)
      .select()
      .single();
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    onUpdated(data as Profile);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("editProfile")}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 py-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group relative rounded-full focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <PerryAvatar
              name={me.full_name}
              avatarUrl={me.avatar_url}
              size="lg"
              frame={me.equipped_frame}
            />
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100">
              <ImageIcon className="h-6 w-6" />
            </div>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void pickAvatar(f);
              e.target.value = "";
            }}
          />
          <div className="w-full">
            <label className="mb-1 block text-xs text-muted-foreground">{t("fullName")}</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="w-full">
            <label className="mb-1 block text-xs text-muted-foreground">{t("bio")}</label>
            <Input value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} />
          </div>
          <div className="w-full">
            <label className="mb-1 block text-xs text-muted-foreground">{t("spotifyLink")}</label>
            <Input
              value={spotify}
              onChange={(e) => setSpotify(e.target.value)}
              placeholder="https://open.spotify.com/track/..."
            />
            <p className="mt-1 text-[11px] text-muted-foreground">{t("spotifyHint")}</p>
          </div>
          <div className="w-full text-xs text-muted-foreground">@{me.username}</div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CallDialog({
  kind,
  peer,
  onClose,
  t,
}: {
  kind: null | "audio" | "video";
  peer: Profile | null;
  onClose: () => void;
  t: (k: any) => string;
}) {
  const [seconds, setSeconds] = useState(0);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (!kind) {
      setSeconds(0);
      setConnected(false);
      return;
    }
    const connectT = setTimeout(() => setConnected(true), 2200);
    const tick = setInterval(() => setSeconds((s) => (connected ? s + 1 : s)), 1000);
    return () => {
      clearTimeout(connectT);
      clearInterval(tick);
    };
  }, [kind, connected]);
  if (!kind || !peer) return null;
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return (
    <Dialog open={!!kind} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm overflow-hidden border-0 p-0">
        <div
          className="flex flex-col items-center gap-5 px-6 py-10 text-primary-foreground"
          style={{ backgroundImage: "var(--gradient-primary)" }}
        >
          <div className="text-xs uppercase tracking-widest opacity-80">
            {kind === "video" ? t("videoCall") : t("voiceCall")}
          </div>
          <PerryAvatar name={peer.full_name} avatarUrl={peer.avatar_url} size="lg" />
          <div className="text-center">
            <div className="text-xl font-semibold">{peer.full_name}</div>
            <div className="mt-1 text-sm opacity-80">
              {connected ? `${mm}:${ss}` : t("calling")}
            </div>
          </div>
          <div className="mt-2 flex items-center gap-4">
            {kind === "video" && (
              <Button
                size="icon"
                variant="secondary"
                className="h-12 w-12 rounded-full"
                aria-label={t("videoCall")}
              >
                <Video className="h-5 w-5" />
              </Button>
            )}
            <Button
              size="icon"
              onClick={() => {
                onClose();
                toast(t("callEnded"));
              }}
              className="h-14 w-14 rounded-full bg-red-500 text-white hover:bg-red-600"
              aria-label={t("endCall")}
            >
              <PhoneOff className="h-6 w-6" />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
