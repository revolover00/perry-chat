import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePerry } from "@/lib/perry-context";
import { PerryAvatar } from "./Avatar";
import { ThemeToggle } from "./ThemeToggle";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  Search, Send, LogOut, MessageCircle, ArrowLeft, Loader2,
  Smile, Sticker, Phone, Video, PhoneOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import EmojiPicker, { Theme as EmojiTheme } from "emoji-picker-react";

const STICKERS = [
  "🎉","🔥","😂","😍","🥳","😎","🤩","😭","🤔","👏",
  "🙏","💯","💖","🌹","🌟","🍕","☕","🎂","🎁","⚽",
  "🐶","🐱","🦄","🌈","🚀","✨","💎","🎵","📚","💡",
];
const STICKER_PREFIX = "::sticker::";

interface Profile {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  is_online: boolean;
  last_seen: string;
  auth_user_id: string | null;
}

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  is_read: boolean;
}

interface ChatRow {
  peer: Profile;
  last: Message;
  unread: number;
}

function formatTime(ts: string, lang: "en" | "ar") {
  const d = new Date(ts);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? d.toLocaleTimeString(lang === "ar" ? "ar" : "en", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString(lang === "ar" ? "ar" : "en", { day: "2-digit", month: "short" });
}

export function ChatLayout({ userId }: { userId: string }) {
  const { t, lang, theme } = usePerry();
  const [me, setMe] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [peers, setPeers] = useState<Record<string, Profile>>({});
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [active, setActive] = useState<Profile | null>(null);
  const [composer, setComposer] = useState("");
  const [loadingChat, setLoadingChat] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [callKind, setCallKind] = useState<null | "audio" | "video">(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load self profile + all messages involving me
  useEffect(() => {
    let cancel = false;
    (async () => {
      const { data: myProf } = await supabase
        .from("profiles")
        .select("*")
        .eq("auth_user_id", userId)
        .maybeSingle();
      if (cancel || !myProf) return;
      setMe(myProf as Profile);

      const { data: msgs } = await supabase
        .from("messages")
        .select("*")
        .or(`sender_id.eq.${myProf.id},receiver_id.eq.${myProf.id}`)
        .order("created_at", { ascending: true });
      if (cancel) return;
      setMessages((msgs ?? []) as Message[]);

      // Fetch all peer profiles
      const peerIds = new Set<string>();
      (msgs ?? []).forEach((m) => {
        peerIds.add(m.sender_id === myProf.id ? m.receiver_id : m.sender_id);
      });
      if (peerIds.size) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("*")
          .in("id", Array.from(peerIds));
        const map: Record<string, Profile> = {};
        (profs ?? []).forEach((p) => (map[p.id] = p as Profile));
        if (!cancel) setPeers(map);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [userId]);

  // Realtime new messages
  useEffect(() => {
    if (!me) return;
    const ch = supabase
      .channel(`messages:${me.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        async (payload) => {
          const m = payload.new as Message;
          if (m.sender_id !== me.id && m.receiver_id !== me.id) return;
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
          const peerId = m.sender_id === me.id ? m.receiver_id : m.sender_id;
          if (!peers[peerId]) {
            const { data } = await supabase.from("profiles").select("*").eq("id", peerId).maybeSingle();
            if (data) setPeers((p) => ({ ...p, [peerId]: data as Profile }));
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [me, peers]);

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
      setSearchResults(((data ?? []) as Profile[]).filter((p) => p.id !== me?.id));
    }, 200);
    return () => clearTimeout(tm);
  }, [search, me?.id]);

  // Auto-scroll on new message
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, active?.id]);

  // Derive conversation list
  const chatRows = useMemo<ChatRow[]>(() => {
    if (!me) return [];
    const byPeer = new Map<string, Message[]>();
    for (const m of messages) {
      const peerId = m.sender_id === me.id ? m.receiver_id : m.sender_id;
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
  }, [me, messages, peers]);

  const activeMessages = useMemo(() => {
    if (!me || !active) return [];
    return messages.filter(
      (m) =>
        (m.sender_id === me.id && m.receiver_id === active.id) ||
        (m.sender_id === active.id && m.receiver_id === me.id),
    );
  }, [messages, me, active]);

  async function openChat(peer: Profile) {
    setActive(peer);
    setSearch("");
    setSearchResults([]);
    setLoadingChat(true);
    // Cache peer
    setPeers((p) => ({ ...p, [peer.id]: peer }));
    // Mark unread as read
    if (me) {
      await supabase
        .from("messages")
        .update({ is_read: true })
        .eq("sender_id", peer.id)
        .eq("receiver_id", me.id)
        .eq("is_read", false);
      setMessages((prev) =>
        prev.map((m) =>
          m.sender_id === peer.id && m.receiver_id === me.id ? { ...m, is_read: true } : m,
        ),
      );
    }
    setLoadingChat(false);
  }

  async function send(textOverride?: string) {
    const content = (textOverride ?? composer).trim();
    if (!content || !me || !active) return;
    if (textOverride === undefined) setComposer("");
    const optimistic: Message = {
      id: `tmp-${Date.now()}`,
      sender_id: me.id,
      receiver_id: active.id,
      content,
      created_at: new Date().toISOString(),
      is_read: false,
    };
    setMessages((prev) => [...prev, optimistic]);
    const { data, error } = await supabase
      .from("messages")
      .insert({ sender_id: me.id, receiver_id: active.id, content })
      .select()
      .single();
    if (error) {
      toast.error(error.message);
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      return;
    }
    setMessages((prev) => prev.map((m) => (m.id === optimistic.id ? (data as Message) : m)));
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  if (!me) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      {/* Sidebar */}
      <aside
        className={cn(
          "flex h-full w-full flex-col border-e border-border bg-[var(--sidebar)] md:w-[360px] md:shrink-0",
          active && "hidden md:flex",
        )}
      >
        {/* Sidebar header */}
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <PerryAvatar name={me.full_name} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{me.full_name}</div>
            <div className="truncate text-xs text-muted-foreground">@{me.username}</div>
          </div>
          <ThemeToggle />
          <Button variant="ghost" size="icon" onClick={signOut} aria-label={t("signOut")} className="rounded-full">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>

        {/* Search */}
        <div className="px-3 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("searchUsers")}
              className="h-10 rounded-full bg-muted ps-9 border-0 focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>
        </div>

        {/* List */}
        <div className="scrollbar-thin flex-1 overflow-y-auto">
          {search.trim() ? (
            <SearchList results={searchResults} onPick={openChat} t={t} />
          ) : (
            <ChatList rows={chatRows} active={active} onPick={openChat} lang={lang} t={t} />
          )}
        </div>
      </aside>

      {/* Chat panel */}
      <main className={cn("flex h-full flex-1 flex-col", !active && "hidden md:flex")}>
        {active ? (
          <>
            {/* Header */}
            <div className="flex items-center gap-3 border-b border-border bg-card/60 px-4 py-3 backdrop-blur">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden rounded-full"
                onClick={() => setActive(null)}
                aria-label="Back"
              >
                <ArrowLeft className="h-4 w-4 rtl-flip" />
              </Button>
              <PerryAvatar name={active.full_name} online={active.is_online} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{active.full_name}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {active.is_online ? t("online") : `${t("lastSeen")} · @${active.username}`}
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full"
                onClick={() => setCallKind("audio")}
                aria-label={t("voiceCall")}
              >
                <Phone className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full"
                onClick={() => setCallKind("video")}
                aria-label={t("videoCall")}
              >
                <Video className="h-4 w-4" />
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
                  {activeMessages.map((m, i) => {
                    const mine = m.sender_id === me.id;
                    const prev = activeMessages[i - 1];
                    const groupStart = !prev || prev.sender_id !== m.sender_id;
                    const isSticker = m.content.startsWith(STICKER_PREFIX);
                    const stickerEmoji = isSticker ? m.content.slice(STICKER_PREFIX.length) : "";
                    return (
                      <div
                        key={m.id}
                        className={cn(
                          "animate-msg-in flex",
                          mine ? "justify-end" : "justify-start",
                          groupStart ? "mt-2" : "mt-0.5",
                        )}
                      >
                        {isSticker ? (
                          <div className="flex flex-col items-end">
                            <div className="select-none text-6xl leading-none drop-shadow-sm">
                              {stickerEmoji}
                            </div>
                            <div className="mt-1 text-[10px] text-muted-foreground">
                              {formatTime(m.created_at, lang)}
                            </div>
                          </div>
                        ) : (
                        <div
                          className={cn(
                            "max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-snug shadow-sm",
                            mine
                              ? "bg-[var(--bubble-sent)] text-[var(--bubble-sent-foreground)] bubble-tail-right"
                              : "bg-[var(--bubble-received)] text-[var(--bubble-received-foreground)] bubble-tail-left",
                          )}
                        >
                          <div className="whitespace-pre-wrap break-words">{m.content}</div>
                          <div
                            className={cn(
                              "mt-0.5 text-end text-[10px] opacity-70",
                              mine ? "text-primary-foreground/80" : "text-muted-foreground",
                            )}
                          >
                            {formatTime(m.created_at, lang)}
                          </div>
                        </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Composer */}
            <div className="border-t border-border bg-card/60 px-4 py-3 backdrop-blur">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="mx-auto flex max-w-3xl items-center gap-2"
              >
                <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11 shrink-0 rounded-full"
                      aria-label={t("emoji")}
                    >
                      <Smile className="h-5 w-5" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent side="top" align="start" className="w-auto border-0 p-0">
                    <EmojiPicker
                      theme={theme === "dark" ? EmojiTheme.DARK : EmojiTheme.LIGHT}
                      onEmojiClick={(e) => {
                        setComposer((c) => c + e.emoji);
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
                      className="h-11 w-11 shrink-0 rounded-full"
                      aria-label={t("stickers")}
                    >
                      <Sticker className="h-5 w-5" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent side="top" align="start" className="w-72 p-3">
                    <div className="mb-2 text-xs font-semibold text-muted-foreground">
                      {t("stickers")}
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {STICKERS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setStickerOpen(false);
                            send(`${STICKER_PREFIX}${s}`);
                          }}
                          className="flex h-12 w-12 items-center justify-center rounded-lg text-3xl transition-transform hover:scale-110 hover:bg-accent"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
                <Input
                  value={composer}
                  onChange={(e) => setComposer(e.target.value)}
                  placeholder={t("typeMessage")}
                  className="h-11 flex-1 rounded-full border-0 bg-muted px-4 focus-visible:ring-2 focus-visible:ring-primary"
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={!composer.trim()}
                  className="h-11 w-11 shrink-0 rounded-full shadow-[var(--shadow-soft)]"
                  style={{ backgroundImage: "var(--gradient-primary)" }}
                  aria-label={t("send")}
                >
                  <Send className="h-4 w-4 rtl-flip" />
                </Button>
              </form>
            </div>
          </>
        ) : (
          <EmptyChat t={t} />
        )}
      </main>
      <CallDialog
        kind={callKind}
        peer={active}
        onClose={() => setCallKind(null)}
        t={t}
      />
    </div>
  );
}

function ChatList({
  rows,
  active,
  onPick,
  lang,
  t,
}: {
  rows: ChatRow[];
  active: Profile | null;
  onPick: (p: Profile) => void;
  lang: "en" | "ar";
  t: (k: any) => string;
}) {
  if (rows.length === 0) {
    return (
      <div className="px-6 py-16 text-center">
        <MessageCircle className="mx-auto h-10 w-10 text-muted-foreground/40" />
        <div className="mt-4 text-sm font-medium">{t("noChats")}</div>
        <div className="mt-1 text-xs text-muted-foreground">{t("noChatsHint")}</div>
      </div>
    );
  }
  return (
    <ul className="px-2 pb-4">
      {rows.map(({ peer, last, unread }) => (
        <li key={peer.id}>
          <button
            onClick={() => onPick(peer)}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-start transition-colors hover:bg-accent",
              active?.id === peer.id && "bg-accent",
            )}
          >
            <PerryAvatar name={peer.full_name} online={peer.is_online} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <div className="truncate text-sm font-semibold">{peer.full_name}</div>
                <div className="shrink-0 text-[11px] text-muted-foreground">
                  {formatTime(last.created_at, lang)}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="truncate text-xs text-muted-foreground">{last.content}</div>
                {unread > 0 && (
                  <span className="ms-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                    {unread}
                  </span>
                )}
              </div>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}

function SearchList({
  results,
  onPick,
  t,
}: {
  results: Profile[];
  onPick: (p: Profile) => void;
  t: (k: any) => string;
}) {
  if (results.length === 0) {
    return <div className="py-12 text-center text-sm text-muted-foreground">{t("noResults")}</div>;
  }
  return (
    <ul className="px-2 pb-4">
      {results.map((p) => (
        <li key={p.id}>
          <button
            onClick={() => onPick(p)}
            className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-start transition-colors hover:bg-accent"
          >
            <PerryAvatar name={p.full_name} online={p.is_online} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{p.full_name}</div>
              <div className="truncate text-xs text-muted-foreground">@{p.username}</div>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}

function EmptyChat({ t }: { t: (k: any) => string }) {
  return (
    <div className="flex flex-1 items-center justify-center bg-background">
      <div className="text-center">
        <div
          className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl text-primary-foreground shadow-[var(--shadow-soft)]"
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

function CallDialog({
  kind, peer, onClose, t,
}: {
  kind: null | "audio" | "video";
  peer: Profile | null;
  onClose: () => void;
  t: (k: any) => string;
}) {
  const [seconds, setSeconds] = useState(0);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (!kind) { setSeconds(0); setConnected(false); return; }
    const connectT = setTimeout(() => setConnected(true), 2200);
    const tick = setInterval(() => setSeconds((s) => (connected ? s + 1 : s)), 1000);
    return () => { clearTimeout(connectT); clearInterval(tick); };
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
          <PerryAvatar name={peer.full_name} size="lg" />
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
              onClick={() => { onClose(); toast(t("callEnded")); }}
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