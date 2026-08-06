import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SecureImg, SecureVideo } from "./SecureMedia";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { PerryAvatar } from "./Avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { X, Trash2, Eye, Send, Heart } from "lucide-react";
import { toast } from "sonner";
import type { StoryRow, ProfileLite } from "./StoriesBar";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  profileId: string | null;
  me: ProfileLite;
  peers: Record<string, ProfileLite>;
  onClose: () => void;
  onReply: (peerId: string, text: string) => Promise<void>;
  t: (k: any) => string;
  lang: "en" | "ar";
}

const STORY_DURATION = 5000;

export function StoryViewer({ open, profileId, me, peers, onClose, onReply, t, lang }: Props) {
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [idx, setIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [reply, setReply] = useState("");
  const [paused, setPaused] = useState(false);
  const [viewers, setViewers] = useState<{ profile_id: string; viewed_at: string }[]>([]);
  const [likers, setLikers] = useState<Set<string>>(new Set());
  const [showViewers, setShowViewers] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [likeBurst, setLikeBurst] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const elapsedRef = useRef<number>(0);

  const owner = profileId ? (profileId === me.id ? me : peers[profileId]) : null;
  const isMine = profileId === me.id;

  useEffect(() => {
    if (!open || !profileId) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("stories")
        .select("*")
        .eq("profile_id", profileId)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: true });
      if (!cancelled) {
        setStories((data as StoryRow[]) || []);
        setIdx(0); setProgress(0); elapsedRef.current = 0;
      }
    })();
    return () => { cancelled = true; };
  }, [open, profileId]);

  const current = stories[idx];

  // Mark as viewed
  useEffect(() => {
    if (!current || isMine) return;
    void supabase.from("story_views").insert({ story_id: current.id, viewer_id: me.id }).then(() => {});
  }, [current?.id, isMine, me.id]);

  // Load like state + counts for current story
  useEffect(() => {
    if (!current) { setLiked(false); setLikeCount(0); return; }
    let cancel = false;
    (async () => {
      const { data } = await supabase
        .from("story_reactions")
        .select("profile_id")
        .eq("story_id", current.id)
        .eq("emoji", "❤️");
      if (cancel) return;
      const list = (data || []) as { profile_id: string }[];
      setLikeCount(list.length);
      setLiked(list.some((r) => r.profile_id === me.id));
    })();
    return () => { cancel = true; };
  }, [current?.id, me.id]);

  async function toggleLike() {
    if (!current || isMine) return;
    if (liked) {
      setLiked(false);
      setLikeCount((c) => Math.max(0, c - 1));
      await supabase.from("story_reactions").delete()
        .eq("story_id", current.id).eq("profile_id", me.id).eq("emoji", "❤️");
    } else {
      setLiked(true);
      setLikeCount((c) => c + 1);
      setLikeBurst((b) => b + 1);
      const { error } = await supabase.from("story_reactions").insert({
        story_id: current.id, profile_id: me.id, emoji: "❤️",
      });
      if (error && !error.message.includes("duplicate")) {
        setLiked(false);
        setLikeCount((c) => Math.max(0, c - 1));
        toast.error(error.message);
      }
    }
  }

  // Load viewers when owned
  useEffect(() => {
    if (!current || !isMine) { setViewers([]); setLikers(new Set()); return; }
    (async () => {
      const [{ data: vs }, { data: rs }] = await Promise.all([
        supabase.from("story_views").select("viewer_id, viewed_at")
          .eq("story_id", current.id).order("viewed_at", { ascending: false }),
        supabase.from("story_reactions").select("profile_id")
          .eq("story_id", current.id).eq("emoji", "❤️"),
      ]);
      setViewers(((vs || []) as any[]).map((d) => ({ profile_id: d.viewer_id, viewed_at: d.viewed_at })));
      setLikers(new Set(((rs || []) as any[]).map((r) => r.profile_id)));
    })();
  }, [current?.id, isMine]);

  // Progress
  useEffect(() => {
    if (!open || !current || paused || showViewers) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    if (current.media_type === "video") return; // video drives itself
    startRef.current = performance.now() - elapsedRef.current;
    const step = (now: number) => {
      const el = now - startRef.current;
      elapsedRef.current = el;
      const p = Math.min(1, el / STORY_DURATION);
      setProgress(p);
      if (p >= 1) {
        elapsedRef.current = 0;
        advance(1);
      } else {
        rafRef.current = requestAnimationFrame(step);
      }
    };
    rafRef.current = requestAnimationFrame(step);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, current?.id, paused, showViewers]);

  function advance(dir: 1 | -1) {
    elapsedRef.current = 0;
    setProgress(0);
    setIdx((i) => {
      const next = i + dir;
      if (next < 0) return 0;
      if (next >= stories.length) { onClose(); return i; }
      return next;
    });
  }

  async function deleteStory() {
    if (!current) return;
    const { error } = await supabase.from("stories").delete().eq("id", current.id);
    if (error) { toast.error(error.message); return; }
    const nextStories = stories.filter((s) => s.id !== current.id);
    setStories(nextStories);
    if (nextStories.length === 0) onClose();
    else setIdx((i) => Math.min(i, nextStories.length - 1));
    setProgress(0); elapsedRef.current = 0;
  }

  async function sendReply() {
    if (!reply.trim() || !profileId || isMine) return;
    await onReply(profileId, reply.trim());
    setReply("");
    toast.success("✓");
  }

  if (!open || !owner || !current) {
    return (
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-w-md border-0 bg-black p-0" />
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md overflow-hidden border-0 bg-black p-0 text-white">
        <div className="relative aspect-[9/16] w-full select-none">
          {/* Progress bars */}
          <div className="absolute inset-x-2 top-2 z-20 flex gap-1">
            {stories.map((s, i) => (
              <div key={s.id} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/30">
                <div className="h-full bg-white" style={{
                  width: i < idx ? "100%" : i === idx ? `${progress * 100}%` : "0%",
                  transition: i === idx ? "none" : "width 0.1s linear",
                }} />
              </div>
            ))}
          </div>

          {/* Header */}
          <div className="absolute inset-x-0 top-6 z-20 flex items-center gap-2 px-3 pt-2">
            <PerryAvatar name={owner.full_name} avatarUrl={owner.avatar_url} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{owner.full_name}</div>
              <div className="text-[11px] text-white/70">
                {new Date(current.created_at).toLocaleTimeString(lang === "ar" ? "ar" : "en", { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
            {isMine && (
              <button onClick={deleteStory} className="rounded-full p-2 hover:bg-white/10" aria-label={t("deleteStory")}>
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button onClick={onClose} className="rounded-full p-2 hover:bg-white/10" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Media */}
          <div className="absolute inset-0 flex items-center justify-center"
            style={current.media_type === "text" ? { background: current.bg_color || "oklch(0.3 0.1 260)" } : undefined}>
            {current.media_type === "image" && current.media_url && (
              <SecureImg url={current.media_url} alt="" className="h-full w-full object-contain" />
            )}
            {current.media_type === "video" && current.media_url && (
              <SecureVideo
                url={current.media_url}
                autoPlay
                playsInline
                controls={false}
                onTimeUpdate={(e) => {
                  const v = e.currentTarget;
                  if (v.duration) setProgress(v.currentTime / v.duration);
                }}
                onEnded={() => advance(1)}
                className="h-full w-full object-contain"
              />
            )}
            {current.media_type === "text" && (
              <div className="px-6 text-center text-2xl font-bold leading-snug">{current.text_content}</div>
            )}
          </div>

          {/* Caption */}
          {current.caption && current.media_type !== "text" && (
            <div className="absolute inset-x-0 bottom-16 z-10 px-4 text-center text-sm">{current.caption}</div>
          )}

          {/* Tap zones */}
          <button className="absolute inset-y-0 start-0 z-10 w-1/3" onClick={() => advance(-1)}
            onMouseDown={() => setPaused(true)} onMouseUp={() => setPaused(false)} aria-label="Previous" />
          <button className="absolute inset-y-0 end-0 z-10 w-1/3" onClick={() => advance(1)}
            onMouseDown={() => setPaused(true)} onMouseUp={() => setPaused(false)} aria-label="Next" />

          {/* Footer */}
          <div className="absolute inset-x-0 bottom-0 z-20 flex items-center gap-2 bg-gradient-to-t from-black/80 to-transparent p-3">
            {isMine ? (
              <>
                <button onClick={() => setShowViewers((v) => !v)}
                  className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs">
                  <Eye className="h-3.5 w-3.5" /> {viewers.length} {t("viewers")}
                </button>
                {likeCount > 0 && (
                  <span className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs">
                    <Heart className="h-3.5 w-3.5 fill-[oklch(0.68_0.2_25)] text-[oklch(0.68_0.2_25)]" />
                    {likeCount}
                  </span>
                )}
              </>
            ) : (
              <>
                <Input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
                  onKeyDown={(e) => { if (e.key === "Enter") void sendReply(); }}
                  placeholder={t("replyToStory")}
                  className="h-10 flex-1 rounded-full border-white/30 bg-white/10 text-white placeholder:text-white/60"
                />
                <button
                  onClick={toggleLike}
                  className={cn(
                    "relative grid h-10 w-10 place-items-center rounded-full transition-transform active:scale-90",
                    liked ? "bg-white/15" : "bg-white/10 hover:bg-white/20",
                  )}
                  aria-label="Like story"
                >
                  <Heart
                    className={cn(
                      "h-5 w-5 transition-all",
                      liked ? "fill-[oklch(0.68_0.2_25)] text-[oklch(0.68_0.2_25)] scale-110" : "text-white",
                    )}
                  />
                  {likeBurst > 0 && (
                    <Heart
                      key={likeBurst}
                      className="pointer-events-none absolute h-5 w-5 fill-[oklch(0.68_0.2_25)] text-[oklch(0.68_0.2_25)] animate-[heartPop_0.6s_ease-out_forwards]"
                    />
                  )}
                </button>
                <Button size="icon" onClick={sendReply} disabled={!reply.trim()}
                  className="h-10 w-10 rounded-full">
                  <Send className="h-4 w-4 rtl-flip" />
                </Button>
              </>
            )}
          </div>

          {/* Viewers panel */}
          {isMine && showViewers && (
            <div className="absolute inset-x-0 bottom-0 z-30 max-h-[60%] overflow-y-auto rounded-t-2xl bg-card p-4 text-foreground">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-sm font-semibold">{t("viewers")} ({viewers.length})</div>
                <button onClick={() => setShowViewers(false)} className="rounded-full p-1 hover:bg-accent">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {viewers.length === 0 ? (
                <div className="py-6 text-center text-sm text-muted-foreground">{t("noViewers")}</div>
              ) : (
                <ul className="space-y-2">
                  {viewers.map((v) => {
                    const p = peers[v.profile_id];
                    if (!p) return null;
                    return (
                      <li key={v.profile_id} className="flex items-center gap-3">
                        <PerryAvatar name={p.full_name} avatarUrl={p.avatar_url} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <div className="truncate text-sm font-medium">{p.full_name}</div>
                            {likers.has(v.profile_id) && (
                              <Heart className="h-3.5 w-3.5 shrink-0 fill-[oklch(0.68_0.2_25)] text-[oklch(0.68_0.2_25)]" />
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {new Date(v.viewed_at).toLocaleString(lang === "ar" ? "ar" : "en", { hour: "2-digit", minute: "2-digit" })}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}