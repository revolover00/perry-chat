import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SecureImg, SecureVideo, useSignedUrl } from "./SecureMedia";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { PerryAvatar } from "./Avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  X,
  Trash2,
  Eye,
  Send,
  Heart,
  Volume2,
  VolumeX,
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
  Loader2,
  SmilePlus,
  Star,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import { sanitizeText } from "@/lib/security";
import type { StoryRow, ProfileLite } from "./StoriesBar";
import { cn } from "@/lib/utils";
import { prefetchMedia } from "@/lib/media-helpers";

const AUDIENCES = ["public", "friends", "close"] as const;

interface Props {
  open: boolean;
  profileId: string | null;
  /** Ordered list of story owners, used to hop between users like Instagram. */
  order?: string[];
  me: ProfileLite;
  peers: Record<string, ProfileLite>;
  onClose: () => void;
  onNavigate?: (profileId: string) => void;
  onReply: (peerId: string, text: string, story: StorySnapshot) => Promise<void>;
  t: (k: any) => string;
  lang: "en" | "ar";
}

/** Snapshot of the story being replied to — stored on the DM message (reply_story). */
export interface StorySnapshot {
  id: string;
  owner_id: string;
  kind: "text" | "media";
  text?: string | null;
  bg_color?: string | null;
  media_url?: string | null;
  media_type?: string | null;
}

const IMAGE_DURATION = 5000;
const TEXT_DURATION = 7000;
const QUICK_REACTIONS = ["❤️", "😂", "😮", "😢", "👏", "🔥"];

export function StoryViewer({
  open,
  profileId,
  order = [],
  me,
  peers,
  onClose,
  onNavigate,
  onReply,
  t,
  lang,
}: Props) {
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [idx, setIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [reply, setReply] = useState("");
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [mediaReady, setMediaReady] = useState(false);
  const [muted, setMuted] = useState(true);
  const [viewers, setViewers] = useState<{ profile_id: string; viewed_at: string }[]>([]);
  const [viewerProfiles, setViewerProfiles] = useState<Record<string, ProfileLite>>({});
  const [reactorEmoji, setReactorEmoji] = useState<Record<string, string>>({});
  const [showViewers, setShowViewers] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [myReaction, setMyReaction] = useState<string | null>(null);
  const [reactionCount, setReactionCount] = useState(0);
  const [burst, setBurst] = useState<{ id: number; emoji: string } | null>(null);
  const [audienceOpen, setAudienceOpen] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef(0);
  const elapsedRef = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touchRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const owner = profileId ? (profileId === me.id ? me : peers[profileId]) : null;
  const isMine = profileId === me.id;
  const current = stories[idx];
  const orderPos = profileId ? order.indexOf(profileId) : -1;

  const nextStory = stories[idx + 1];
  // Preload the next media so transitions feel instant.
  useSignedUrl(nextStory?.media_url ?? null);

  /* ---------- load stories for the active owner ---------- */
  useEffect(() => {
    if (!open || !profileId) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      const { data } = await supabase
        .from("stories")
        .select("*")
        .eq("profile_id", profileId)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: true });
      if (cancelled) return;
      const list = (data as StoryRow[]) || [];
      setStories(list);
      // Warm every slide of this owner up front for instant transitions.
      void prefetchMedia(list.map((s) => ({ url: s.media_url, type: s.media_type })));
      setLoading(false);
      setShowViewers(false);
      setShowReactions(false);
      setConfirmDelete(false);
      setAudienceOpen(false);
      elapsedRef.current = 0;
      setProgress(0);
      setMediaReady(false);
      // resume on the first unseen story (Instagram behaviour)
      if (!list.length) {
        setIdx(0);
        return;
      }
      if (profileId === me.id) {
        setIdx(0);
        return;
      }
      const { data: seen } = await supabase
        .from("story_views")
        .select("story_id")
        .eq("viewer_id", me.id)
        .in(
          "story_id",
          list.map((s) => s.id),
        );
      if (cancelled) return;
      const seenIds = new Set((seen || []).map((v: any) => v.story_id));
      const firstUnseen = list.findIndex((s) => !seenIds.has(s.id));
      setIdx(firstUnseen === -1 ? 0 : firstUnseen);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, profileId, me.id]);

  useEffect(() => {
    setMediaReady(current?.media_type === "text");
  }, [current?.id, current?.media_type]);

  /* ---------- mark as viewed ---------- */
  useEffect(() => {
    if (!open || !current || isMine) return;
    void supabase
      .from("story_views")
      .upsert({ story_id: current.id, viewer_id: me.id }, { onConflict: "story_id,viewer_id" })
      .then(() => {});
  }, [open, current?.id, isMine, me.id]);

  /* ---------- reactions of the current story ---------- */
  const loadReactions = useCallback(
    async (storyId: string) => {
      const { data } = await supabase
        .from("story_reactions")
        .select("profile_id, emoji")
        .eq("story_id", storyId);
      const rows = (data || []) as { profile_id: string; emoji: string }[];
      setReactionCount(rows.length);
      setMyReaction(rows.find((r) => r.profile_id === me.id)?.emoji ?? null);
      const map: Record<string, string> = {};
      rows.forEach((r) => (map[r.profile_id] = r.emoji));
      setReactorEmoji(map);
    },
    [me.id],
  );

  useEffect(() => {
    if (!current) {
      setMyReaction(null);
      setReactionCount(0);
      setReactorEmoji({});
      return;
    }
    void loadReactions(current.id);
  }, [current?.id, loadReactions]);

  async function react(emoji: string) {
    if (!current || isMine) return;
    setShowReactions(false);
    const previous = myReaction;
    if (previous === emoji) {
      setMyReaction(null);
      setReactionCount((c) => Math.max(0, c - 1));
      await supabase
        .from("story_reactions")
        .delete()
        .eq("story_id", current.id)
        .eq("profile_id", me.id)
        .eq("emoji", emoji);
      return;
    }
    setMyReaction(emoji);
    setBurst({ id: Date.now(), emoji });
    setReactionCount((c) => (previous ? c : c + 1));
    if (previous) {
      await supabase
        .from("story_reactions")
        .delete()
        .eq("story_id", current.id)
        .eq("profile_id", me.id);
    }
    const { error } = await supabase
      .from("story_reactions")
      .upsert(
        { story_id: current.id, profile_id: me.id, emoji },
        { onConflict: "story_id,profile_id,emoji" },
      );
    if (error) {
      setMyReaction(previous);
      toast.error(error.message);
    }
  }

  /* ---------- viewers (owner only) ---------- */
  useEffect(() => {
    if (!current || !isMine) {
      setViewers([]);
      return;
    }
    let cancel = false;
    (async () => {
      const { data: vs } = await supabase
        .from("story_views")
        .select("viewer_id, viewed_at")
        .eq("story_id", current.id)
        .order("viewed_at", { ascending: false });
      if (cancel) return;
      const list = ((vs || []) as any[]).map((d) => ({
        profile_id: d.viewer_id,
        viewed_at: d.viewed_at,
      }));
      setViewers(list);
      const missing = list.map((v) => v.profile_id).filter((id) => !peers[id] && id !== me.id);
      if (missing.length) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, full_name, username, avatar_url")
          .in("id", missing);
        if (!cancel && profs) {
          const map: Record<string, ProfileLite> = {};
          (profs as any[]).forEach((p) => (map[p.id] = p));
          setViewerProfiles((prev) => ({ ...prev, ...map }));
        }
      }
    })();
    return () => {
      cancel = true;
    };
  }, [current?.id, isMine, me.id, peers]);

  /* ---------- navigation ---------- */
  const goToUser = useCallback(
    (dir: 1 | -1) => {
      if (orderPos < 0 || !onNavigate) {
        if (dir === 1) onClose();
        return;
      }
      const next = orderPos + dir;
      if (next < 0) return;
      if (next >= order.length) {
        onClose();
        return;
      }
      onNavigate(order[next]);
    },
    [orderPos, order, onNavigate, onClose],
  );

  const advance = useCallback(
    (dir: 1 | -1) => {
      elapsedRef.current = 0;
      setProgress(0);
      setIdx((i) => {
        const next = i + dir;
        if (next < 0) {
          goToUser(-1);
          return i;
        }
        if (next >= stories.length) {
          goToUser(1);
          return i;
        }
        return next;
      });
    },
    [stories.length, goToUser],
  );

  /* ---------- progress timer ---------- */
  const blocked = paused || holding || showViewers || showReactions || confirmDelete || !mediaReady;

  useEffect(() => {
    if (!open || !current) return;
    const v = videoRef.current;
    if (current.media_type === "video" && v) {
      if (blocked) v.pause();
      else void v.play().catch(() => {});
      return;
    }
    if (blocked) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    const duration = current.media_type === "text" ? TEXT_DURATION : IMAGE_DURATION;
    startRef.current = performance.now() - elapsedRef.current;
    const step = (now: number) => {
      const el = now - startRef.current;
      elapsedRef.current = el;
      const p = Math.min(1, el / duration);
      setProgress(p);
      if (p >= 1) {
        elapsedRef.current = 0;
        advance(1);
      } else rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [open, current?.id, current?.media_type, blocked, advance]);

  /* ---------- keyboard ---------- */
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        advance(lang === "ar" ? -1 : 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        advance(lang === "ar" ? 1 : -1);
      } else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, advance, onClose, lang]);

  /* ---------- actions ---------- */
  async function deleteStory() {
    if (!current) return;
    const { error } = await supabase.from("stories").delete().eq("id", current.id);
    setConfirmDelete(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const rest = stories.filter((s) => s.id !== current.id);
    setStories(rest);
    if (!rest.length) {
      onClose();
      return;
    }
    setIdx((i) => Math.min(i, rest.length - 1));
    setProgress(0);
    elapsedRef.current = 0;
  }

  async function sendReply() {
    const text = sanitizeText(reply, 500).trim();
    if (!text || !profileId || isMine || !current) return;
    setReply("");
    const snap: StorySnapshot = {
      id: current.id,
      owner_id: current.profile_id,
      kind: current.text_content ? "text" : "media",
      text: current.text_content,
      bg_color: current.bg_color,
      media_url: current.media_url,
      media_type: current.media_type,
    };
    await onReply(profileId, text, snap);
    toast.success(t("storySent"));
  }

  const timeLabel = useMemo(() => {
    if (!current) return "";
    const diff = Date.now() - new Date(current.created_at).getTime();
    const h = Math.floor(diff / 3600000);
    const m = Math.floor(diff / 60000);
    if (m < 1) return t("justNow");
    if (h < 1) return `${m} ${t("minutesAgo")}`;
    return `${h} ${t("hoursAgo")}`;
  }, [current?.created_at, t]);

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="max-w-md overflow-hidden border-0 bg-black p-0 text-white [&>button]:hidden"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div
          className="relative aspect-[9/16] max-h-[88vh] w-full select-none overflow-hidden"
          onTouchStart={(e) => {
            const tch = e.touches[0];
            touchRef.current = { x: tch.clientX, y: tch.clientY, time: Date.now() };
            setHolding(true);
          }}
          onTouchEnd={(e) => {
            setHolding(false);
            const start = touchRef.current;
            touchRef.current = null;
            if (!start) return;
            const tch = e.changedTouches[0];
            const dx = tch.clientX - start.x;
            const dy = tch.clientY - start.y;
            if (dy > 90 && Math.abs(dy) > Math.abs(dx)) {
              onClose();
              return;
            }
            if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy)) {
              goToUser(dx < 0 ? (lang === "ar" ? -1 : 1) : lang === "ar" ? 1 : -1);
            }
          }}
        >
          {loading || !owner ? (
            <div className="grid h-full w-full place-items-center">
              <Loader2 className="h-6 w-6 animate-spin text-white/70" />
            </div>
          ) : !current ? (
            <div className="grid h-full w-full place-items-center gap-3 text-center text-sm text-white/70">
              <div>{t("noStories")}</div>
              <Button variant="secondary" size="sm" onClick={onClose}>
                {t("close")}
              </Button>
            </div>
          ) : (
            <>
              {/* Progress bars */}
              <div className="absolute inset-x-2 top-2 z-30 flex gap-1">
                {stories.map((s, i) => (
                  <div
                    key={s.id}
                    className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30"
                  >
                    <div
                      className="h-full rounded-full bg-white"
                      style={{ width: i < idx ? "100%" : i === idx ? `${progress * 100}%` : "0%" }}
                    />
                  </div>
                ))}
              </div>

              {/* Header */}
              <div className="absolute inset-x-0 top-4 z-30 flex items-center gap-2 bg-gradient-to-b from-black/70 to-transparent px-3 pb-6 pt-3">
                <PerryAvatar name={owner.full_name} avatarUrl={owner.avatar_url} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{owner.full_name}</span>
                    {current.audience === "close" && (
                      <span
                        className="grid h-5 w-5 shrink-0 place-items-center rounded-[6px] bg-[oklch(0.75_0.18_145)] shadow-[0_0_10px_oklch(0.75_0.18_145)]"
                        title={t("closeFriends")}
                      >
                        <Star className="h-3 w-3 fill-white text-white" />
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-white/70">{timeLabel}</div>
                </div>
                {isMine && (
                  <button
                    onClick={() => setAudienceOpen((v) => !v)}
                    className="rounded-full p-2 hover:bg-white/10"
                    aria-label={t("storyPrivacy")}
                  >
                    <Lock className="h-4 w-4" />
                  </button>
                )}
                {current.media_type === "video" && (
                  <button
                    onClick={() => setMuted((m) => !m)}
                    className="rounded-full p-2 hover:bg-white/10"
                    aria-label={muted ? t("unmute") : t("mute")}
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                )}
                <button
                  onClick={() => setPaused((p) => !p)}
                  className="rounded-full p-2 hover:bg-white/10"
                  aria-label={paused ? t("resume") : t("pause")}
                >
                  {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                </button>
                {isMine && (
                  <button
                    onClick={() => setConfirmDelete(true)}
                    className="rounded-full p-2 hover:bg-white/10"
                    aria-label={t("deleteStory")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="rounded-full p-2 hover:bg-white/10"
                  aria-label={t("close")}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Story privacy editor (owner only) */}
              {isMine && audienceOpen && (
                <div className="absolute inset-x-3 top-20 z-40 rounded-2xl bg-black/80 p-3 backdrop-blur">
                  <div className="pb-2 text-xs font-semibold text-white/80">
                    {t("storyAudience")}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {AUDIENCES.map((a) => (
                      <button
                        key={a}
                        onClick={async () => {
                          const { error } = await supabase
                            .from("stories")
                            .update({ audience: a } as any)
                            .eq("id", current.id);
                          if (error) {
                            toast.error(error.message);
                            return;
                          }
                          setStories((prev) =>
                            prev.map((s) => (s.id === current.id ? { ...s, audience: a } : s)),
                          );
                          toast.success(t("saved"));
                        }}
                        className={cn(
                          "rounded-full px-3 py-1.5 text-xs font-semibold",
                          (current.audience ?? "friends") === a
                            ? "bg-white text-black"
                            : "bg-white/15 text-white",
                        )}
                      >
                        {a === "public"
                          ? t("audiencePublic")
                          : a === "friends"
                            ? t("audienceFriends")
                            : t("audienceClose")}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Media */}
              <div
                className="absolute inset-0 flex items-center justify-center"
                style={
                  current.media_type === "text"
                    ? { background: current.bg_color || "oklch(0.3 0.1 260)" }
                    : undefined
                }
              >
                {current.media_type === "image" && current.media_url && (
                  <SecureImg
                    key={current.id}
                    cached
                    url={current.media_url}
                    alt={current.caption || ""}
                    onLoad={() => setMediaReady(true)}
                    className="h-full w-full object-contain"
                  />
                )}
                {current.media_type === "video" && current.media_url && (
                  <SecureVideo
                    key={current.id}
                    cached
                    ref={videoRef as any}
                    url={current.media_url}
                    autoPlay
                    playsInline
                    muted={muted}
                    controls={false}
                    onLoadedData={() => setMediaReady(true)}
                    onWaiting={() => setMediaReady(false)}
                    onPlaying={() => setMediaReady(true)}
                    onTimeUpdate={(e) => {
                      const v = e.currentTarget;
                      if (v.duration) setProgress(v.currentTime / v.duration);
                    }}
                    onEnded={() => advance(1)}
                    className="h-full w-full object-contain"
                  />
                )}
                {current.media_type === "text" && (
                  <div className="px-8 text-center text-2xl font-bold leading-snug drop-shadow">
                    {sanitizeText(current.text_content, 500)}
                  </div>
                )}
                {!mediaReady && current.media_type !== "text" && (
                  <div className="pointer-events-none absolute inset-0 grid place-items-center">
                    <Loader2 className="h-6 w-6 animate-spin text-white/70" />
                  </div>
                )}
              </div>

              {/* Caption */}
              {current.caption && current.media_type !== "text" && (
                <div className="absolute inset-x-0 bottom-20 z-20 px-4">
                  <p className="mx-auto max-w-sm rounded-2xl bg-black/45 px-3 py-2 text-center text-sm backdrop-blur-sm">
                    {sanitizeText(current.caption, 500)}
                  </p>
                </div>
              )}

              {/* Tap zones */}
              <button
                className="absolute inset-y-14 start-0 z-10 w-1/3 cursor-default"
                onClick={() => advance(-1)}
                aria-label={t("previous")}
                onMouseDown={() => setHolding(true)}
                onMouseUp={() => setHolding(false)}
                onMouseLeave={() => setHolding(false)}
              />
              <button
                className="absolute inset-y-14 end-0 z-10 w-1/3 cursor-default"
                onClick={() => advance(1)}
                aria-label={t("next")}
                onMouseDown={() => setHolding(true)}
                onMouseUp={() => setHolding(false)}
                onMouseLeave={() => setHolding(false)}
              />

              {/* Desktop arrows between users */}
              {order.length > 1 && (
                <>
                  <button
                    onClick={() => goToUser(-1)}
                    disabled={orderPos <= 0}
                    className="absolute start-1 top-1/2 z-30 hidden -translate-y-1/2 rounded-full bg-white/10 p-2 disabled:opacity-0 hover:bg-white/20 md:block"
                    aria-label={t("previous")}
                  >
                    <ChevronLeft className="h-4 w-4 rtl-flip" />
                  </button>
                  <button
                    onClick={() => goToUser(1)}
                    disabled={orderPos >= order.length - 1}
                    className="absolute end-1 top-1/2 z-30 hidden -translate-y-1/2 rounded-full bg-white/10 p-2 disabled:opacity-0 hover:bg-white/20 md:block"
                    aria-label={t("next")}
                  >
                    <ChevronRight className="h-4 w-4 rtl-flip" />
                  </button>
                </>
              )}

              {/* Reaction burst */}
              {burst && (
                <div
                  key={burst.id}
                  className="pointer-events-none absolute inset-0 z-30 grid place-items-center"
                  onAnimationEnd={() => setBurst(null)}
                >
                  <span className="animate-[heartPop_0.7s_ease-out_forwards] text-6xl">
                    {burst.emoji}
                  </span>
                </div>
              )}

              {/* Footer */}
              <div className="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/85 to-transparent p-3 pt-8">
                {showReactions && !isMine && (
                  <div className="mb-2 flex items-center justify-center gap-1.5 rounded-full bg-black/60 p-2 backdrop-blur">
                    {QUICK_REACTIONS.map((e) => (
                      <button
                        key={e}
                        onClick={() => react(e)}
                        className={cn(
                          "grid h-9 w-9 place-items-center rounded-full text-xl transition-transform hover:scale-125",
                          myReaction === e && "bg-white/20",
                        )}
                      >
                        {e}
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  {isMine ? (
                    <>
                      <button
                        onClick={() => setShowViewers(true)}
                        className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" /> {viewers.length} {t("viewers")}
                      </button>
                      {reactionCount > 0 && (
                        <span className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs">
                          <Heart className="h-3.5 w-3.5 fill-[oklch(0.68_0.2_25)] text-[oklch(0.68_0.2_25)]" />
                          {reactionCount}
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <Input
                        value={reply}
                        onChange={(e) => setReply(e.target.value)}
                        onFocus={() => setPaused(true)}
                        onBlur={() => setPaused(false)}
                        maxLength={500}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void sendReply();
                        }}
                        placeholder={t("replyToStory")}
                        className="h-10 flex-1 rounded-full border-white/30 bg-white/10 text-white placeholder:text-white/60"
                      />
                      <button
                        onClick={() => setShowReactions((s) => !s)}
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20"
                        aria-label={t("react")}
                      >
                        {myReaction ? (
                          <span className="text-lg">{myReaction}</span>
                        ) : (
                          <SmilePlus className="h-5 w-5" />
                        )}
                      </button>
                      <button
                        onClick={() => react("❤️")}
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 transition-transform active:scale-90 hover:bg-white/20"
                        aria-label="Like story"
                      >
                        <Heart
                          className={cn(
                            "h-5 w-5 transition-all",
                            myReaction === "❤️"
                              ? "scale-110 fill-[oklch(0.68_0.2_25)] text-[oklch(0.68_0.2_25)]"
                              : "text-white",
                          )}
                        />
                      </button>
                      <Button
                        size="icon"
                        onClick={sendReply}
                        disabled={!reply.trim()}
                        className="h-10 w-10 shrink-0 rounded-full"
                      >
                        <Send className="h-4 w-4 rtl-flip" />
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {/* Viewers sheet */}
              {isMine && showViewers && (
                <div className="absolute inset-x-0 bottom-0 z-40 max-h-[65%] overflow-y-auto rounded-t-2xl bg-card p-4 text-foreground">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="text-sm font-semibold">
                      {t("viewers")} ({viewers.length})
                    </div>
                    <button
                      onClick={() => setShowViewers(false)}
                      className="rounded-full p-1 hover:bg-accent"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {viewers.length === 0 ? (
                    <div className="py-6 text-center text-sm text-muted-foreground">
                      {t("noViewers")}
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {viewers.map((v) => {
                        const p = peers[v.profile_id] || viewerProfiles[v.profile_id];
                        const emoji = reactorEmoji[v.profile_id];
                        return (
                          <li key={v.profile_id} className="flex items-center gap-3">
                            <PerryAvatar
                              name={p?.full_name || "?"}
                              avatarUrl={p?.avatar_url ?? null}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <div className="truncate text-sm font-medium">
                                  {p?.full_name || "…"}
                                </div>
                                {emoji && <span className="shrink-0 text-sm">{emoji}</span>}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {new Date(v.viewed_at).toLocaleString(lang === "ar" ? "ar" : "en", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {/* Delete confirm */}
              {confirmDelete && (
                <div className="absolute inset-0 z-50 grid place-items-center bg-black/70 p-6">
                  <div className="w-full max-w-xs rounded-2xl bg-card p-4 text-foreground">
                    <div className="mb-4 text-sm font-medium">{t("confirmDeleteStory")}</div>
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                        {t("cancel")}
                      </Button>
                      <Button variant="destructive" size="sm" onClick={deleteStory}>
                        {t("delete")}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
