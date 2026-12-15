import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { usePerry } from "@/lib/perry-context";
import { useFriends } from "@/lib/friends";
import { useMe, type MeLite } from "@/lib/use-me";
import { uploadToBucket, UploadRejected, resolveMediaUrl } from "@/lib/media-helpers";
import { genericError } from "@/lib/security";
import { PerryAvatar } from "./Avatar";
import { FriendButton } from "./FriendButton";
import { ProfileEditor } from "./ProfileEditor";
import { SpotifyCard } from "./SpotifyCard";
import { SecureImg } from "./SecureMedia";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  MessageCircle,
  Users,
  Camera,
  Images,
  CalendarDays,
  Send,
  Palette,
} from "lucide-react";

/** Owner-selectable banner gradients — stored as `preset:<index>` in banner_url. */
const BANNER_PRESETS = [
  "linear-gradient(135deg, #f472b6, #7c3aed)",
  "linear-gradient(135deg, #38bdf8, #0ea5e9)",
  "linear-gradient(135deg, #34d399, #059669)",
  "linear-gradient(135deg, #fb923c, #ea580c)",
  "linear-gradient(135deg, #a78bfa, #4f46e5)",
  "linear-gradient(135deg, #111827, #4b5563)",
  "linear-gradient(135deg, #fbbf24, #f59e0b)",
  "linear-gradient(135deg, #0f172a, #1e293b, #334155)",
  // Animated "profile effect" presets (index >= 8 → .banner-animated)
  "linear-gradient(115deg, #6366f1, #a855f7, #6366f1)",
  "linear-gradient(115deg, #0ea5e9, #22d3ee, #0ea5e9)",
  "linear-gradient(115deg, #f43f5e, #f97316, #f43f5e)",
  "linear-gradient(115deg, #10b981, #84cc16, #10b981)",
];
const ANIMATED_PRESET_FROM = 8;

type ProfileRow = MeLite & {
  banner_url?: string | null;
  created_at?: string;
  spotify_track_url?: string | null;
};

type Tab = "about" | "media" | "friends";

interface MediaRow {
  id: string;
  message_type: string;
  media_url: string | null;
}

export function ProfilePage({ userId }: { userId: string }) {
  const { t, dir, lang } = usePerry();
  const me = useMe();
  const friends = useFriends(me?.id ?? null, t as any);
  const [editing, setEditing] = useState(false);
  const [p, setP] = useState<ProfileRow | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>("about");
  const [stats, setStats] = useState<{ messages: number; media: number } | null>(null);
  const [mediaRows, setMediaRows] = useState<MediaRow[]>([]);
  const [friendProfiles, setFriendProfiles] = useState<MeLite[]>([]);
  const [bannerBusy, setBannerBusy] = useState(false);
  const [bannerPicker, setBannerPicker] = useState(false);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const ar = lang === "ar";

  useEffect(() => {
    void supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .is("deleted_at", null)
      .maybeSingle()
      .then(({ data }) => setP((data as ProfileRow) ?? null));
  }, [userId]);

  /* Stats + media + friends lists (only data RLS lets this viewer see) */
  useEffect(() => {
    if (!p || !me) return;
    let cancelled = false;
    (async () => {
      const msgFilter =
        p.id === me.id
          ? `sender_id.eq.${me.id},receiver_id.eq.${me.id}`
          : `and(sender_id.eq.${me.id},receiver_id.eq.${p.id}),and(sender_id.eq.${p.id},receiver_id.eq.${me.id})`;

      const [{ count: messages }, { count: media }, { data: mediaList }] = await Promise.all([
        supabase.from("messages").select("id", { count: "exact", head: true }).or(msgFilter),
        supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .or(msgFilter)
          .in("message_type", ["image", "video", "gif"])
          .not("media_url", "is", null),
        supabase
          .from("messages")
          .select("id, message_type, media_url")
          .or(msgFilter)
          .in("message_type", ["image", "video", "gif"])
          .not("media_url", "is", null)
          .order("created_at", { ascending: false })
          .limit(30),
      ]);
      if (cancelled) return;
      setStats({ messages: messages ?? 0, media: media ?? 0 });
      setMediaRows((mediaList as MediaRow[]) ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, [p?.id, me?.id]);

  /* Friends tab (own profile only — RLS keeps other people's lists private) */
  useEffect(() => {
    if (!p || !me || p.id !== me.id || tab !== "friends") return;
    let cancelled = false;
    (async () => {
      const ids = Array.from(friends.friendIds);
      if (!ids.length) {
        setFriendProfiles([]);
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url, bio")
        .in("id", ids);
      if (!cancelled) setFriendProfiles((data as MeLite[]) ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, p?.id, me?.id, friends.loaded, friends.friendIds]);

  async function onBannerFile(file: File) {
    setBannerBusy(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const authUserId = sess.session?.user.id;
      if (!authUserId || !me) throw new Error("no session");
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const { url } = await uploadToBucket(authUserId, file, ext, "banner", "image");
      const { error } = await supabase.from("profiles").update({ banner_url: url }).eq("id", me.id);
      if (error) throw error;
      setP((prev) => (prev ? { ...prev, banner_url: url } : prev));
      toast.success(ar ? "تم تحديث الغلاف" : "Banner updated");
    } catch (e) {
      if (e instanceof UploadRejected) {
        toast.error(
          ar ? "الصورة غير مناسبة (حجم أو نوع غير مدعوم)" : "Image rejected (size or type)",
        );
      } else {
        toast.error(genericError(lang));
      }
    } finally {
      setBannerBusy(false);
    }
  }

  async function onBannerPreset(value: string | null) {
    if (!me) return;
    setBannerBusy(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ banner_url: value })
        .eq("id", me.id);
      if (error) throw error;
      setP((prev) => (prev ? { ...prev, banner_url: value } : prev));
      setBannerPicker(false);
      toast.success(ar ? "تم تحديث الغلاف" : "Banner updated");
    } catch {
      toast.error(genericError(lang));
    } finally {
      setBannerBusy(false);
    }
  }

  async function openMedia(row: MediaRow) {
    const url = await resolveMediaUrl(row.media_url);
    if (url) window.open(url, "_blank", "noopener");
  }

  const Back = dir === "rtl" ? ArrowRight : ArrowLeft;
  if (p === undefined || !me) {
    return (
      <div className="flex h-[100dvh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!p) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-3 text-muted-foreground">
        {ar ? "المستخدم غير موجود" : "User not found"}
        <Link to="/chat" className="text-primary hover:underline">
          {t("back")}
        </Link>
      </div>
    );
  }
  const isMe = p.id === me.id;
  const isFriend = friends.friendIds.has(p.id);
  const friendCount = isMe ? friends.friendIds.size : null;

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "about", label: ar ? "نبذة" : "About", icon: <CalendarDays className="h-4 w-4" /> },
    { id: "media", label: ar ? "الوسائط" : "Media", icon: <Images className="h-4 w-4" /> },
    ...(isMe
      ? [
          {
            id: "friends" as Tab,
            label: ar ? "الأصدقاء" : "Friends",
            icon: <Users className="h-4 w-4" />,
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto min-h-[100dvh] w-full max-w-2xl bg-background text-foreground">
      {/* Banner */}
      <div
        className="relative h-44 overflow-hidden"
        style={{ backgroundImage: "var(--gradient-primary)" }}
      >
        {p.banner_url?.startsWith("preset:")
          ? (() => {
              const idx = Number(p.banner_url!.slice(7)) % BANNER_PRESETS.length;
              return (
                <div
                  className={`h-full w-full ${idx >= ANIMATED_PRESET_FROM ? "banner-animated" : ""}`}
                  style={{ background: BANNER_PRESETS[idx] }}
                />
              );
            })()
          : p.banner_url && (
              <SecureImg url={p.banner_url} alt="" className="h-full w-full object-cover" />
            )}
        <Link
          to="/chat"
          aria-label={t("back")}
          className="absolute start-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-background/70 backdrop-blur hover:bg-background"
        >
          <Back className="h-5 w-5" />
        </Link>
        {bannerPicker && (
          <div className="absolute bottom-14 end-3 z-20 rounded-xl border border-border bg-card p-2.5 shadow-lg">
            <div className="grid grid-cols-4 gap-1.5">
              {BANNER_PRESETS.map((g, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Banner preset ${i + 1}`}
                  onClick={() => void onBannerPreset(`preset:${i}`)}
                  className="h-8 w-12 rounded-md border border-border transition-transform hover:scale-105"
                  style={{ background: g }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => void onBannerPreset(null)}
              className="mt-2 w-full rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {ar ? "إزالة الغلاف" : "Remove banner"}
            </button>
          </div>
        )}
        {isMe && (
          <>
            <button
              onClick={() => setBannerPicker((v) => !v)}
              disabled={bannerBusy}
              aria-label={ar ? "اختيار غلاف جاهز" : "Pick a banner preset"}
              className="absolute bottom-3 end-14 grid h-9 w-9 place-items-center rounded-full bg-background/70 text-foreground backdrop-blur transition-colors hover:bg-background"
            >
              <Palette className="h-4 w-4" />
            </button>
            <button
              onClick={() => bannerInputRef.current?.click()}
              disabled={bannerBusy}
              aria-label={ar ? "تغيير الغلاف" : "Change banner"}
              className="absolute bottom-3 end-3 grid h-9 w-9 place-items-center rounded-full bg-background/70 text-foreground backdrop-blur transition-colors hover:bg-background"
            >
              {bannerBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
            </button>
            <input
              ref={bannerInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onBannerFile(f);
                e.target.value = "";
              }}
            />
          </>
        )}
      </div>

      <div className="-mt-12 px-5">
        <div className="inline-block rounded-full bg-background p-1">
          <PerryAvatar
            name={p.full_name}
            avatarUrl={p.avatar_url}
            size="lg"
            frame={p.equipped_frame}
          />
        </div>
        <h1 className="mt-3 text-2xl font-bold">{p.full_name}</h1>
        <p className="text-sm text-muted-foreground">@{p.username}</p>

        {/* Stats strip */}
        <div className="mt-4 flex items-center gap-4 rounded-2xl border border-border bg-card px-4 py-3 text-sm">
          {isMe && friendCount !== null && (
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <span className="font-semibold tabular-nums">{friendCount}</span>
              <span className="text-xs text-muted-foreground">{ar ? "صديق" : "friends"}</span>
            </div>
          )}
          {!isMe && p.created_at && (
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary" />
              <span className="text-xs text-muted-foreground">
                {ar ? "منذ" : "joined"}{" "}
                {new Date(p.created_at).toLocaleDateString(ar ? "ar" : "en", {
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Send className="h-4 w-4 text-primary" />
            <span className="font-semibold tabular-nums">{stats ? stats.messages : "…"}</span>
            <span className="text-xs text-muted-foreground">{ar ? "رسالة" : "messages"}</span>
          </div>
          <div className="flex items-center gap-2">
            <Images className="h-4 w-4 text-primary" />
            <span className="font-semibold tabular-nums">{stats ? stats.media : "…"}</span>
            <span className="text-xs text-muted-foreground">{ar ? "وسائط" : "media"}</span>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {isMe ? (
            <>
              <Button onClick={() => setEditing((v) => !v)}>{t("editProfile")}</Button>
              <Button asChild variant="outline">
                <Link to="/settings">{t("settings")}</Link>
              </Button>
            </>
          ) : (
            <>
              <FriendButton friends={friends} pid={p.id} t={t as any} size="default" />
              {isFriend && (
                <Button asChild variant="secondary" className="rounded-full">
                  <Link to="/chat/$conversationId" params={{ conversationId: p.id }}>
                    <MessageCircle className="me-2 h-4 w-4" />
                    {ar ? "مراسلة" : "Message"}
                  </Link>
                </Button>
              )}
            </>
          )}
        </div>

        {/* Tabs */}
        <div className="mt-5 flex gap-1 rounded-full border border-border bg-card p-1">
          {tabs.map((tb) => (
            <button
              key={tb.id}
              onClick={() => setTab(tb.id)}
              aria-pressed={tab === tb.id}
              className={
                tab === tb.id
                  ? "flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  : "flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
              }
            >
              {tb.icon}
              {tb.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="py-5">
          {tab === "about" && (
            <div className="space-y-4">
              {p.bio ? (
                <p className="whitespace-pre-wrap text-sm">{p.bio}</p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {ar ? "لا توجد نبذة بعد" : "No bio yet"}
                </p>
              )}
              {"spotify_track_url" in p &&
                typeof p.spotify_track_url === "string" &&
                p.spotify_track_url && <SpotifyCard url={p.spotify_track_url} />}
            </div>
          )}

          {tab === "media" && (
            <>
              {mediaRows.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {ar ? "لا توجد وسائط بعد" : "No media yet"}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {mediaRows.map((row) => (
                    <button
                      key={row.id}
                      onClick={() => void openMedia(row)}
                      className="aspect-square overflow-hidden rounded-xl bg-muted ring-1 ring-border transition-transform hover:scale-[1.02]"
                      aria-label={ar ? "فتح الوسائط" : "Open media"}
                    >
                      <SecureImg
                        url={row.media_url}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === "friends" && isMe && (
            <>
              {friendProfiles.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {ar ? "لا يوجد أصدقاء بعد" : "No friends yet"}
                </p>
              ) : (
                <ul className="space-y-1">
                  {friendProfiles.map((f) => (
                    <li key={f.id}>
                      <Link
                        to="/profile/$userId"
                        params={{ userId: f.id }}
                        className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-accent"
                      >
                        <PerryAvatar name={f.full_name} avatarUrl={f.avatar_url} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{f.full_name}</p>
                          <p className="truncate text-xs text-muted-foreground">@{f.username}</p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>

      {isMe && editing && (
        <OwnProfileEditor profile={p} onUpdated={setP} onClose={() => setEditing(false)} />
      )}
    </div>
  );
}

function OwnProfileEditor({
  profile,
  onUpdated,
  onClose,
}: {
  profile: ProfileRow;
  onUpdated: (p: ProfileRow) => void;
  onClose: () => void;
}) {
  const { t } = usePerry();
  const [authId, setAuthId] = useState<string | null>(null);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setAuthId(data.session?.user.id ?? null));
  }, []);
  if (!authId) return null;
  return (
    <ProfileEditor
      open
      onOpenChange={(open) => !open && onClose()}
      me={profile}
      userId={authId}
      onUpdated={onUpdated}
      t={t}
    />
  );
}
