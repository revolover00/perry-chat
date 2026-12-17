import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Music, Pause, Play, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { resolveMediaUrl, uploadToBucketWithProgress, UploadRejected } from "@/lib/media-helpers";
import { renderEmojiText, EMOJI_SM } from "@/lib/emoji-glyphs";
import { MUSIC_CATALOG, type CatalogTrack } from "@/lib/music-catalog";
import type { Json } from "@/integrations/supabase/types";
import { PerryAvatar } from "./Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** A note's music: catalog path (/music/…) or an uploaded perry-media: ref. */
interface NoteMusic {
  title: string;
  artist?: string;
  url: string;
  artwork?: string;
}

export interface NoteRow {
  id: string;
  profile_id: string;
  content: string;
  music: NoteMusic | null;
  created_at: string;
  expires_at: string;
}

interface Props {
  me: {
    id: string;
    full_name: string;
    username?: string;
    avatar_url?: string | null;
    equipped_frame?: string | null;
  };
  peers: Record<
    string,
    {
      id: string;
      full_name: string;
      username?: string;
      avatar_url?: string | null;
      equipped_frame?: string | null;
    }
  >;
  onOpenChat: (profileId: string) => void;
  lang: "en" | "ar";
}

function timeAgo(iso: string, lang: "en" | "ar"): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return lang === "ar" ? "الآن" : "just now";
  if (m < 60) return lang === "ar" ? `منذ ${m} د` : `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return lang === "ar" ? `منذ ${h} س` : `${h}h`;
  const d = Math.floor(h / 24);
  return lang === "ar" ? `منذ ${d} ي` : `${d}d`;
}

/** Resolves a note's music url (catalog path stays as-is; uploads get signed). */
async function noteMusicSrc(url: string): Promise<string | null> {
  if (url.startsWith("perry-media:")) return resolveMediaUrl(url);
  if (url.startsWith("/") || /^https?:\/\//i.test(url)) return url;
  return null;
}

type SearchTrack = {
  id: string;
  title: string;
  artist: string;
  url: string;
  artwork?: string;
};

/**
 * Live song search over Apple's catalog (≈ Spotify-sized, CORS-open,
 * no API key) — returns30s previews, the same clip length notes need.
 */
async function searchCatalogSongs(term: string, signal?: AbortSignal): Promise<SearchTrack[]> {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=20`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`search failed (${res.status})`);
  const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
  return (data.results ?? [])
    .filter(
      (r) =>
        typeof r.previewUrl === "string" &&
        (r.previewUrl as string).startsWith("https://") &&
        typeof r.trackName === "string",
    )
    .map((r) => ({
      id: `itunes-${String(r.trackId ?? Math.random())}`,
      title: r.trackName as string,
      artist: String(r.artistName ?? ""),
      url: r.previewUrl as string,
      artwork: typeof r.artworkUrl100 === "string" ? (r.artworkUrl100 as string) : undefined,
    }));
}

function useAudioPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => setProgress(a.duration ? a.currentTime / a.duration : 0);
    const onEnd = () => {
      setPlayingId(null);
      setProgress(0);
    };
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("ended", onEnd);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("ended", onEnd);
    };
  }, []);

  async function toggle(id: string, url: string) {
    const a = audioRef.current;
    if (!a) return;
    if (playingId === id) {
      a.pause();
      setPlayingId(null);
      return;
    }
    const src = await noteMusicSrc(url);
    if (!src) return;
    a.src = src;
    try {
      await a.play();
      setPlayingId(id);
      setProgress(0);
    } catch {
      setPlayingId(null);
    }
  }

  function stop() {
    audioRef.current?.pause();
    setPlayingId(null);
    setProgress(0);
  }

  return { audioRef, playingId, progress, toggle, stop };
}

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-150"
        style={{ width: `${Math.min(100, Math.round(value * 100))}%` }}
      />
    </div>
  );
}

export function NotesTray({ me, peers, onOpenChat, lang }: Props) {
  const ar = lang === "ar";
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [viewing, setViewing] = useState<NoteRow | null>(null);
  const player = useAudioPlayer();

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("notes")
      .select("*")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });
    if (data) setNotes(data as NoteRow[]);
  }, []);

  useEffect(() => {
    void load();
    const ch = supabase
      .channel("notes-tray")
      .on("postgres_changes", { event: "*", schema: "public", table: "notes" }, () => {
        void load();
      })
      .subscribe();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => {
      supabase.removeChannel(ch);
      window.clearInterval(timer);
    };
  }, [load]);

  const myNote = useMemo(() => notes.find((n) => n.profile_id === me.id) ?? null, [notes, me.id]);
  const friendNotes = useMemo(() => {
    const latest = new Map<string, NoteRow>();
    for (const n of notes) {
      if (n.profile_id === me.id) continue;
      if (!latest.has(n.profile_id)) latest.set(n.profile_id, n);
    }
    return Array.from(latest.values());
  }, [notes, me.id]);

  const personOf = (pid: string) =>
    pid === me.id ? me : (peers[pid] ?? { id: pid, full_name: "…", avatar_url: null });

  async function deleteNote(id: string) {
    await supabase.from("notes").delete().eq("id", id);
    setViewing(null);
    void load();
  }

  return (
    <div className="border-b border-border/60">
      <audio ref={player.audioRef} preload="none" />
      <div className="flex items-center gap-3 overflow-x-auto px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* Own note / add */}
        <button
          type="button"
          onClick={() => (myNote ? setViewing(myNote) : setComposerOpen(true))}
          className="flex w-16 shrink-0 flex-col items-center gap-1"
        >
          <div className="relative">
            <PerryAvatar
              name={me.full_name}
              avatarUrl={me.avatar_url}
              size="sm"
              frame={me.equipped_frame}
            />
            {!myNote && (
              <span className="absolute -bottom-0.5 -end-0.5 grid h-5 w-5 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground">
                <Plus className="h-3 w-3" />
              </span>
            )}
            {myNote && (
              <span className="absolute -bottom-1 start-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-primary" />
            )}
          </div>
          <span className="w-full truncate text-center text-[10px] text-muted-foreground">
            {myNote ? (ar ? "نوتتك" : "Your note") : ar ? "أضف" : "Note"}
          </span>
        </button>

        {friendNotes.map((n) => {
          const p = personOf(n.profile_id);
          const preview = n.music && !n.content ? null : n.content;
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => setViewing(n)}
              className="flex w-16 shrink-0 flex-col items-center gap-1"
            >
              <div className="relative">
                <PerryAvatar name={p.full_name} avatarUrl={p.avatar_url} size="sm" />
                {preview && (
                  <span className="absolute -top-1.5 start-1/2 max-w-[64px] -translate-x-1/2 truncate rounded-full border border-border bg-card px-1.5 py-0.5 text-[9px] leading-tight text-foreground shadow-sm">
                    {renderEmojiText(preview, EMOJI_SM)}
                  </span>
                )}
                {n.music && (
                  <span className="absolute -bottom-0.5 -end-0.5 grid h-4 w-4 place-items-center rounded-full border border-background bg-primary text-primary-foreground">
                    <Music className="h-2.5 w-2.5" />
                  </span>
                )}
              </div>
              <span className="w-full truncate text-center text-[10px] text-muted-foreground">
                {p.full_name.split(" ")[0]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Viewer */}
      <Dialog
        open={!!viewing}
        onOpenChange={(o) => {
          if (!o) {
            setViewing(null);
            player.stop();
          }
        }}
      >
        <DialogContent className="max-w-sm">
          {(() => {
            const n = viewing;
            if (!n) return null;
            const p = personOf(n.profile_id);
            const mine = n.profile_id === me.id;
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <PerryAvatar name={p.full_name} avatarUrl={p.avatar_url} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-start">
                      {p.full_name}
                      <span className="ms-2 text-xs font-normal text-muted-foreground">
                        {timeAgo(n.created_at, lang)}
                      </span>
                    </span>
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  {n.content && (
                    <p className="whitespace-pre-wrap break-words text-base leading-relaxed">
                      {renderEmojiText(n.content, EMOJI_SM)}
                    </p>
                  )}
                  {n.music && (
                    <div className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2">
                      {n.music.artwork ? (
                        <img
                          src={n.music.artwork}
                          alt=""
                          loading="lazy"
                          className="h-10 w-10 shrink-0 rounded object-cover"
                        />
                      ) : null}
                      <Button
                        type="button"
                        size="icon"
                        variant="secondary"
                        className="h-8 w-8 shrink-0 rounded-full"
                        onClick={() => void player.toggle(n.id, n.music!.url)}
                        aria-label={player.playingId === n.id ? "Pause" : "Play"}
                      >
                        {player.playingId === n.id ? (
                          <Pause className="h-4 w-4" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                      </Button>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold">
                          {n.music.title}
                          {n.music.artist ? (
                            <span className="font-normal text-muted-foreground">
                              {" · "}
                              {n.music.artist}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-1">
                          <ProgressBar value={player.playingId === n.id ? player.progress : 0} />
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    {mine ? (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => void deleteNote(n.id)}
                      >
                        <Trash2 className="me-1 h-3.5 w-3.5" />
                        {ar ? "حذف" : "Delete"}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          player.stop();
                          setViewing(null);
                          onOpenChat(n.profile_id);
                        }}
                      >
                        {ar ? "رد" : "Reply"}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        player.stop();
                        setViewing(null);
                      }}
                    >
                      {ar ? "إغلاق" : "Close"}
                    </Button>
                  </div>
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      <NoteComposer
        open={composerOpen}
        onOpenChange={(o) => {
          setComposerOpen(o);
          if (!o) player.stop();
        }}
        lang={lang}
        meId={me.id}
        existing={myNote}
        onSaved={() => void load()}
        player={player}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Composer: text + music (search ready songs or upload your own)      */
/* ------------------------------------------------------------------ */

function NoteComposer({
  open,
  onOpenChange,
  lang,
  meId,
  existing,
  onSaved,
  player,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  lang: "en" | "ar";
  meId: string;
  existing: NoteRow | null;
  onSaved: () => void;
  player: ReturnType<typeof useAudioPlayer>;
}) {
  const ar = lang === "ar";
  const [content, setContent] = useState("");
  const [music, setMusic] = useState<NoteMusic | null>(null);
  const [query, setQuery] = useState("");
  const [remoteResults, setRemoteResults] = useState<SearchTrack[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const uploadAbort = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (open) {
      setContent(existing?.content ?? "");
      setMusic(existing?.music ?? null);
      setQuery("");
      setUploadPct(null);
    }
  }, [open, existing]);

  // Debounced live search — the bundled catalog shows when the box is empty
  // or while the network search is still settling.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setRemoteResults(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      searchCatalogSongs(q, ctrl.signal)
        .then((r) => {
          if (!ctrl.signal.aborted) {
            setRemoteResults(r);
            setSearching(false);
          }
        })
        .catch(() => {
          if (!ctrl.signal.aborted) {
            setRemoteResults([]);
            setSearching(false);
          }
        });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);

  const results = useMemo<SearchTrack[]>(() => {
    if (remoteResults !== null) return remoteResults;
    const q = query.trim().toLowerCase();
    const list: SearchTrack[] = MUSIC_CATALOG;
    if (!q) return list.slice(0, 8);
    return list
      .filter((t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, remoteResults]);

  async function pickTrack(t: SearchTrack) {
    if (music?.url === t.url) {
      setMusic(null);
      return;
    }
    setMusic({ title: t.title, artist: t.artist, url: t.url, artwork: t.artwork });
    void player.toggle(`composer-${t.id}`, t.url);
  }

  async function handleUpload(file: File) {
    try {
      setUploadPct(0);
      const ext = (file.name.split(".").pop() || "mp3").toLowerCase();
      const { promise, abort } = uploadToBucketWithProgress(
        meId,
        file,
        ext,
        "note-audio",
        "audio",
        (pct) => setUploadPct(pct),
      );
      uploadAbort.current = abort;
      const { url } = await promise;
      setMusic({ title: file.name.replace(/\.[^.]+$/, ""), url });
      setUploadPct(null);
      uploadAbort.current = null;
    } catch (e) {
      setUploadPct(null);
      if (!(e instanceof Error && e.message === "upload cancelled")) {
        // UploadRejected has a reason field; show a generic line otherwise.
        alert(
          e instanceof UploadRejected
            ? ar
              ? "ملف غير مسموح"
              : "File not allowed"
            : ar
              ? "فشل الرفع"
              : "Upload failed",
        );
      }
    }
  }

  async function save() {
    if (saving) return;
    if (!content.trim() && !music) return;
    setSaving(true);
    try {
      if (existing) await supabase.from("notes").delete().eq("id", existing.id);
      const { error } = await supabase.from("notes").insert({
        profile_id: meId,
        content: content.trim().slice(0, 150),
        music: (music ?? null) as unknown as Json,
      });
      if (error) throw error;
      onSaved();
      onOpenChange(false);
    } catch {
      alert(ar ? "تعذر النشر" : "Could not post");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{ar ? "نوتة جديدة" : "New note"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="relative">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value.slice(0, 150))}
              rows={3}
              placeholder={ar ? "بتفكر في إيه؟" : "What's on your mind?"}
              className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
            <span className="absolute bottom-1.5 end-2 text-[10px] text-muted-foreground">
              {content.length}/150
            </span>
          </div>

          {/* Music */}
          <div className="rounded-xl border border-border p-2.5">
            <div className="mb-2 flex items-center gap-2">
              <Music className="h-4 w-4 text-primary" />
              <span className="flex-1 text-xs font-semibold">{ar ? "أضف أغنية" : "Add music"}</span>
              <label className="cursor-pointer rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground transition-colors hover:bg-muted">
                {ar ? "رفع ملف" : "Upload file"}
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUpload(f);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>

            {uploadPct !== null && (
              <div className="mb-2">
                <ProgressBar value={uploadPct / 100} />
                <div className="mt-0.5 text-end text-[10px] text-muted-foreground">
                  {uploadPct}%
                </div>
              </div>
            )}

            {music && (
              <div className="mb-2 flex items-center gap-2 rounded-lg bg-primary/10 px-2 py-1.5 text-xs">
                <Music className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {music.title}
                  {music.artist ? (
                    <span className="font-normal text-muted-foreground"> · {music.artist}</span>
                  ) : null}
                </span>
                <button
                  type="button"
                  onClick={() => setMusic(null)}
                  aria-label="Remove music"
                  className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            <div className="relative mb-1.5">
              <Search className="pointer-events-none absolute start-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={ar ? "ابحث في الأغاني…" : "Search songs…"}
                className="h-8 rounded-full ps-7 text-xs"
              />
            </div>

            <div className="max-h-40 space-y-0.5 overflow-y-auto">
              {searching && (
                <p className="px-2 py-2 text-center text-[11px] text-muted-foreground animate-pulse">
                  {ar ? "جاري البحث في كل الأغاني…" : "Searching every song…"}
                </p>
              )}
              {results.map((t) => {
                const active = music?.url === t.url;
                const playing = player.playingId === `composer-${t.id}`;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => void pickTrack(t)}
                    className={
                      "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-xs transition-colors " +
                      (active ? "bg-primary/15 text-primary" : "hover:bg-muted")
                    }
                  >
                    {t.artwork ? (
                      <img
                        src={t.artwork}
                        alt=""
                        loading="lazy"
                        className="h-8 w-8 shrink-0 rounded object-cover"
                      />
                    ) : (
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-muted">
                        {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{t.title}</span>
                      <span className="block truncate text-[10px] text-muted-foreground">
                        {t.artist}
                      </span>
                    </span>
                  </button>
                );
              })}
              {results.length === 0 && (
                <p className="px-2 py-3 text-center text-[11px] text-muted-foreground">
                  {ar ? "لا نتائج — ارفع ملفك" : "No results — upload your own"}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              {ar ? "إلغاء" : "Cancel"}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving || (!content.trim() && !music)}
              onClick={() => void save()}
            >
              {saving ? "…" : ar ? "نشر" : "Post"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
